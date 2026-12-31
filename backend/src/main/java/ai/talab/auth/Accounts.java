package ai.talab.auth;

import static ai.talab.common.Core.*;

import ai.talab.menu.Catalog;
import jakarta.servlet.http.*;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.stereotype.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class Accounts {
  final JdbcTemplate db;
  final Users users;
  final Catalog catalog;
  final BCryptPasswordEncoder encoder;
  final ResetDelivery mail;

  @Value("${APP_URL:http://localhost:5173}")
  String url;

  @Value("${SMTP_FROM:talab@localhost}")
  String from;

  public Accounts(
      JdbcTemplate db, Users users, Catalog c, BCryptPasswordEncoder encoder, ResetDelivery mail) {
    this.db = db;
    this.users = users;
    catalog = c;
    this.encoder = encoder;
    this.mail = mail;
  }

  @GetMapping("/auth/csrf")
  public Map<String, String> token(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  void start(HttpServletRequest req, Member m) {
    if (req.getSession(false) != null) req.getSession().invalidate();
    req.getSession().setAttribute("member", m);
  }

  UUID create(String name, boolean demo) {
    UUID t = UUID.randomUUID();
    db.update("insert into restaurants(id,name) values(?,?)", t, name);
    db.update("insert into restaurant_settings(tenant,vat) values(?,?)", t, demo ? 15 : 0);
    return t;
  }

  @Transactional
  @PostMapping("/auth/demo")
  public void demo(HttpServletRequest req) {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth != null && auth.getPrincipal() instanceof Member existing && existing.demo()) return;
    var t = create("Nakhla Kitchen", true);
    db.update("insert into demo_sessions(tenant,expires) values(?,now()+interval '2 hours')", t);
    catalog.seed(t);
    start(req, new Member(t, UUID.randomUUID(), "OWNER", true, 0));
  }

  public record Credentials(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Size(min = 10, max = 72) String password,
      @Size(max = 100) String name,
      @Size(max = 100) String restaurant,
      String role) {}

  String hash(String p) {
    check(p.getBytes(StandardCharsets.UTF_8).length <= 72, "password");
    return encoder.encode(p);
  }

  User add(Credentials c, UUID tenant, String role) {
    check(c.name != null && !c.name.isBlank(), "invalid");
    var u =
        users.saveAndFlush(new User(c.name, c.email.toLowerCase(Locale.ROOT), hash(c.password)));
    db.update("insert into restaurant_memberships values(?,?,?)", tenant, u.id, role);
    return u;
  }

  @Transactional
  @PostMapping("/auth/register")
  public void register(@RequestBody @Valid Credentials c, HttpServletRequest req) {
    check(c.restaurant != null && !c.restaurant.isBlank(), "invalid");
    var t = create(c.restaurant, false);
    var u = add(c, t, "OWNER");
    start(req, new Member(t, u.id, "OWNER", false, 0));
  }

  @PostMapping("/auth/login")
  public void login(@RequestBody @Valid Credentials c, HttpServletRequest req) {
    var u = users.findByEmail(c.email.toLowerCase(Locale.ROOT)).orElse(null);
    check(
        encoder.matches(
                c.password,
                u == null
                    ? "$2a$11$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"
                    : u.password)
            && u != null,
        "credentials");
    start(
        req,
        db.queryForObject(
            "select * from restaurant_memberships where member=?",
            (r, n) ->
                new Member(
                    r.getObject("tenant", UUID.class), u.id, r.getString("role"), false, u.epoch),
            u.id));
  }

  @PostMapping("/auth/logout")
  public void logout(HttpServletRequest req) {
    req.getSession().invalidate();
    SecurityContextHolder.clearContext();
  }

  public record EmailForm(@NotBlank @Email @Size(max = 254) String email) {}

  String digest(String token) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException();
    }
  }

  @PostMapping("/auth/forgot")
  public void forgot(@RequestBody @Valid EmailForm form) {
    users
        .findByEmail(form.email.toLowerCase(Locale.ROOT))
        .ifPresent(
            u -> {
              String key = UUID.randomUUID().toString() + UUID.randomUUID();
              db.update(
                  "insert into invitations values(?,?,'reset',now()+interval '20 minutes')",
                  digest(key),
                  u.id);
              var message = new SimpleMailMessage();
              message.setTo(u.email);
              message.setFrom(from);
              message.setSubject("Talab AI · Reset password / استعادة كلمة المرور");
              message.setText(
                  "Reset within 20 minutes / الرابط صالح لمدة ٢٠ دقيقة\n" + url + "/reset#" + key);
              try {
                mail.send(message);
              } catch (MailException e) {
                org.slf4j.LoggerFactory.getLogger(Accounts.class)
                    .warn("Password reset mail delivery failed");
              }
            });
  }

  public record Reset(
      @NotBlank @Size(max = 100) String token,
      @NotBlank @Size(min = 10, max = 72) String password) {}

  @PostMapping("/auth/reset")
  @Transactional
  public void reset(@RequestBody @Valid Reset reset) {
    var ids =
        db.queryForList(
            "delete from invitations where digest=? and purpose='reset' and expires>now() returning"
                + " member",
            UUID.class,
            digest(reset.token));
    check(!ids.isEmpty(), "expired");
    db.update(
        "update users set password=?,epoch=epoch+1 where id=?",
        hash(reset.password),
        ids.getFirst());
    db.update("delete from invitations where member=?", ids.getFirst());
  }

  @GetMapping("/me")
  public Map<String, Object> profile() {
    var data =
        new HashMap<>(
            db.queryForMap(
                "select r.name as restaurant,s.vat,s.inclusive,s.minutes,s.logo,s.retention from"
                    + " restaurants r join restaurant_settings s on r.id=s.tenant where r.id=?",
                tenant()));
    data.put("member", me());
    data.putAll(
        me().demo()
            ? Map.of("name", "Demo", "email", "")
            : db.queryForMap("select name,email from users where id=?", me().id()));
    return data;
  }

  public record Profile(@NotBlank @Size(max = 100) String name) {}

  @PostMapping("/me")
  public void profile(@RequestBody @Valid Profile p) {
    check(!me().demo(), "demoOnly");
    db.update("update users set name=? where id=?", p.name, me().id());
    audit(db, "profile");
  }

  public record Settings(
      @NotBlank @Size(max = 100) String restaurant,
      @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer = 3, fraction = 2)
          BigDecimal vat,
      boolean inclusive,
      @Min(0) @Max(720) int minutes,
      @NotNull @Size(max = 300000) String logo,
      @Min(1) @Max(3650) int retention) {}

  @PostMapping("/settings")
  @Transactional
  @PreAuthorize("hasRole('OWNER')")
  public void settings(@RequestBody @Valid Settings s) {
    Catalog.image(s.logo);
    db.update("update restaurants set name=? where id=?", s.restaurant, tenant());
    db.update(
        "update restaurant_settings set vat=?,inclusive=?,minutes=?,logo=?,retention=? where"
            + " tenant=?",
        s.vat,
        s.inclusive,
        s.minutes,
        s.logo,
        s.retention,
        tenant());
    audit(db, "settings");
  }

  @GetMapping("/team")
  @PreAuthorize("hasRole('OWNER')")
  public List<Map<String, Object>> team() {
    return db.queryForList(
        "select id,name,email,role from users join restaurant_memberships on member=id where"
            + " tenant=?",
        tenant());
  }

  @PostMapping("/team")
  @PreAuthorize("hasRole('OWNER')")
  @Transactional
  public void employee(@RequestBody @Valid Credentials c) {
    check(!me().demo(), "demoOnly");
    check(c.role != null && List.of("MANAGER", "CASHIER", "CHEF").contains(c.role), "invalid");
    var u = add(c, tenant(), c.role);
    audit(db, "add " + u.id);
  }

  @DeleteMapping("/team/{id}")
  @PreAuthorize("hasRole('OWNER')")
  @Transactional
  public void remove(@PathVariable UUID id) {
    check(
        db.update(
                "delete from users where id=? and id in(select member from restaurant_memberships"
                    + " where tenant=? and role<>'OWNER')",
                id,
                tenant())
            == 1,
        "missing");
    audit(db, "remove " + id);
  }

  @GetMapping("/audit")
  @PreAuthorize("hasRole('OWNER')")
  public List<Map<String, Object>> auditList(@RequestParam(defaultValue = "0") int page) {
    return db.queryForList(
        "select a.created,a.action,coalesce(u.name,'—') as name from audit_logs a left join users u"
            + " on a.actor=u.id where a.tenant=? order by a.id desc limit 50 offset ?",
        tenant(),
        Math.max(0, page) * 50L);
  }

  @DeleteMapping("/history")
  @PreAuthorize("hasRole('OWNER')")
  @Transactional
  public void purge() {
    db.update("delete from orders where tenant=? and status in('COMPLETED','CANCELLED')", tenant());
    db.update("delete from translations where tenant=?", tenant());
    audit(db, "purge");
  }

  @Scheduled(fixedDelay = 300000)
  @Transactional
  public void cleanup() {
    db.update(
        "delete from restaurants where id in(select tenant from demo_sessions where"
            + " expires<now())");
    db.update("delete from invitations where expires<now()");
    db.update("delete from assisted_drafts where expires<now()");
    db.update(
        "delete from orders o using restaurant_settings s where o.tenant=s.tenant and o.status"
            + " in('COMPLETED','CANCELLED') and o.created<now()-s.retention*interval '1 day'");
    db.update(
        "delete from audit_logs a using restaurant_settings s where a.tenant=s.tenant and"
            + " a.created<now()-s.retention*interval '1 day'");
  }
}
