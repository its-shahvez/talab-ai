package ai.talab.orders;

import static ai.talab.common.Core.*;
import static ai.talab.orders.Pricing.*;

import ai.talab.menu.Catalog;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.stream.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/v1")
public class Tickets {
  private final Catalog menu;
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final Map<SseEmitter, UUID> listeners = new ConcurrentHashMap<>();

  public Tickets(Catalog menu, JdbcTemplate db, ObjectMapper json) {
    this.menu = menu;
    this.db = db;
    this.json = json;
  }

  public record Order(
      UUID id,
      int number,
      String status,
      Instant created,
      int version,
      Bill bill,
      boolean assisted) {}

  public record Change(
      @NotNull @Valid Cart cart,
      @NotNull UUID request,
      @Min(0) int version,
      @NotNull BigDecimal expected,
      @Size(max = 100) String source) {}

  public record Status(@NotBlank String status, @Min(0) int version) {}

  private Order read(ResultSet r, int n) throws SQLException {
    return new Order(
        r.getObject("id", UUID.class),
        r.getInt("number"),
        r.getString("status"),
        r.getTimestamp("created").toInstant(),
        r.getInt("version"),
        json.readValue(r.getString("snapshot"), Bill.class),
        r.getBoolean("assisted"));
  }

  @GetMapping("/events")
  public SseEmitter events() {
    var s = new SseEmitter(55000L);
    listeners.put(s, tenant());
    s.onCompletion(() -> listeners.remove(s));
    s.onTimeout(s::complete);
    try {
      s.send(SseEmitter.event().comment("connected"));
    } catch (Exception e) {
      listeners.remove(s);
    }
    return s;
  }

  void signal() {
    UUID t = tenant();
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          public void afterCommit() {
            listeners.forEach(
                (s, id) -> {
                  if (t.equals(id))
                    try {
                      s.send("refresh");
                    } catch (Exception e) {
                      listeners.remove(s);
                    }
                });
          }
        });
  }

  @PostMapping("/quote")
  @PreAuthorize("!hasRole('CHEF')")
  public Bill calculate(@RequestBody @Valid Cart c) {
    return db.queryForObject(
        "select name,vat,inclusive,minutes from restaurants join restaurant_settings on tenant=id"
            + " where id=?",
        (r, n) ->
            quote(
                menu.all(),
                c,
                r.getBigDecimal("vat"),
                r.getBoolean("inclusive"),
                r.getString("name"),
                r.getInt("minutes")),
        tenant());
  }

  @GetMapping("/orders")
  @PreAuthorize("!hasRole('CHEF')")
  public List<Order> history(
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "") String status) {
    return db.query(
        "select * from orders where tenant=? and (?='' or status=?) order by created desc limit 25"
            + " offset ?",
        this::read,
        tenant(),
        status,
        status,
        page * 25L);
  }

  @GetMapping("/kitchen")
  public List<Order> active() {
    return db.query(
        "select * from orders where tenant=? and status not in ('CANCELLED','COMPLETED') order by"
            + " created",
        this::read,
        tenant());
  }

  @GetMapping("/orders/{id}")
  @PreAuthorize("!hasRole('CHEF')")
  public Order one(@PathVariable UUID id) {
    return db.queryForObject(
        "select * from orders where tenant=? and id=?", this::read, tenant(), id);
  }

  @GetMapping("/orders/{id}/revisions")
  @PreAuthorize("!hasRole('CHEF')")
  public List<Bill> revisions(@PathVariable UUID id) {
    return db.query(
        "select r.snapshot from order_revisions r join orders o on o.id=r.ticket where tenant=? and"
            + " ticket=? order by r.version desc",
        (r, n) -> json.readValue(r.getString(1), Bill.class),
        tenant(),
        id);
  }

  @Transactional
  @PostMapping("/orders")
  @PreAuthorize("!hasRole('CHEF')")
  public Order confirm(@RequestBody @Valid Change c) {
    return save(c, null);
  }

  @Transactional
  @PutMapping("/orders/{id}")
  @PreAuthorize("!hasRole('CHEF')")
  public Order revise(@RequestBody @Valid Change c, @PathVariable UUID id) {
    return save(c, id);
  }

  Order save(Change c, UUID id) {
    var t = tenant();
    int number =
        db.queryForObject("select number from restaurants where id=? for update", Integer.class, t);
    if (id == null) {
      var old =
          db.query("select * from orders where tenant=? and request=?", this::read, t, c.request);
      if (!old.isEmpty()) return old.getFirst();
    }
    check(!c.cart.lines().isEmpty(), "empty");
    db.queryForList("select id from menu_items where tenant=? and not archived for share", t);
    var cart = c.cart;
    if (!cart.allergy()
        && (Interpreter.allergy(cart.notes())
            || cart.lines().stream().anyMatch(l -> Interpreter.allergy(l.note()))))
      cart = new Cart(cart.lines(), cart.discount(), cart.notes(), cart.priority(), true);
    var b = calculate(cart);
    check(c.expected.compareTo(b.total()) == 0, "priceChanged");
    String data = json.writeValueAsString(b);
    boolean assisted =
        db.update(
                "delete from assisted_drafts where tenant=? and actor=? and request=? and"
                    + " expires>now()",
                t,
                me().id(),
                c.request)
            == 1;
    if (id == null) {
      id = UUID.randomUUID();
      number++;
      db.update("update restaurants set number=? where id=?", number, t);
      db.update(
          "insert into orders(id,tenant,number,request,status,snapshot,total,assisted)"
              + " values(?,?,?,?,'NEW',?::jsonb,?,?)",
          id,
          t,
          number,
          c.request,
          data,
          b.total(),
          assisted);
      db.update(
          "insert into order_status_history(ticket,status,actor) values(?,'NEW',?)", id, me().id());
      audit(db, "NEW #" + number);
    } else {
      var o = one(id);
      check(List.of("NEW", "ACCEPTED").contains(o.status) && o.version == c.version, "changed");
      check(
          db.update(
                  "update orders set snapshot=?::jsonb,total=?,assisted=assisted or"
                      + " ?,version=version+1 where id=? and tenant=? and version=?",
                  data,
                  b.total(),
                  assisted,
                  id,
                  t,
                  c.version)
              == 1,
          "changed");
      db.update(
          "insert into order_revisions(ticket,version,snapshot,actor) values(?,?,?::jsonb,?)",
          id,
          o.version,
          json.writeValueAsString(o.bill),
          me().id());
      db.update("delete from order_items where ticket=?", id);
      audit(db, "edit #" + o.number);
    }
    for (var row : b.rows()) {
      var key =
          db.queryForObject(
              "insert into order_items(ticket,product,name,qty,unit) values(?,?,?,?,?) returning"
                  + " id",
              UUID.class,
              id,
              row.line().id(),
              row.en(),
              row.line().qty(),
              row.unit());
      row.charges()
          .forEach(
              (name, price) ->
                  db.update("insert into order_item_modifiers values(?,?,?)", key, name, price));
    }
    signal();
    return one(id);
  }

  @Transactional
  @PostMapping("/orders/{id}/status")
  public void status(@PathVariable UUID id, @Valid @RequestBody Status s) {
    var old = one(id);
    check(allowed(old.status, s.status) && s.version == old.version, "changed");
    check(!me().role().equals("CHEF") || !s.status.equals("CANCELLED"), "forbidden");
    check(
        db.update(
                "update orders set status=?,version=version+1,ready=case when ?='READY' then now()"
                    + " else ready end where id=? and tenant=? and version=?",
                s.status,
                s.status,
                id,
                tenant(),
                s.version)
            == 1,
        "changed");
    db.update(
        "insert into order_status_history(ticket,status,actor) values(?,?,?)",
        id,
        s.status,
        me().id());
    audit(db, s.status + " #" + old.number);
    signal();
  }

  @GetMapping("/analytics")
  @PreAuthorize("hasAnyRole('OWNER','MANAGER')")
  public Map<String, Object> stats(@RequestParam LocalDate from, @RequestParam LocalDate to) {
    check(!from.isAfter(to) && to.isBefore(from.plusYears(2)), "invalid");
    var zone = ZoneId.of("Asia/Riyadh");
    Object[] args = {
      tenant(),
      from.atStartOfDay(zone).toOffsetDateTime(),
      to.plusDays(1).atStartOfDay(zone).toOffsetDateTime()
    };
    String range = " where tenant=? and created>=? and created<? ";
    var summary =
        new HashMap<>(
            db.queryForMap(
                """
                select count(*) as orders,count(*) filter(where status='CANCELLED') as cancelled,
                count(*) filter(where status not in('COMPLETED','CANCELLED')) as pending,
                count(*) filter(where assisted) as assisted,
                coalesce(sum(total) filter(where status!='CANCELLED'),0) as sales,
                coalesce(round(avg(total) filter(where status!='CANCELLED'),2),0) as average,
                coalesce(round(avg(extract(epoch from ready-created)/60) filter(where status!='CANCELLED'),1),0) as minutes
                from orders
                """
                    + range,
                args));
    summary.put(
        "popular",
        db.queryForList(
            "select name,sum(qty) as qty from orders o join order_items i on o.id=i.ticket"
                + range
                + "and status!='CANCELLED' group by name order by qty desc limit 8",
            args));
    summary.put(
        "hours",
        db.queryForList(
            "select extract(hour from created at time zone 'Asia/Riyadh') as hour,count(*) as qty"
                + " from orders"
                + range
                + "and status!='CANCELLED' group by hour order by hour",
            args));
    return summary;
  }
}
