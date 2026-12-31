package ai.talab.auth;

import static ai.talab.common.Core.*;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.cors.*;
import org.springframework.web.filter.OncePerRequestFilter;

@org.springframework.context.annotation.Configuration
@EnableMethodSecurity
class Security {
  @Bean
  org.springframework.security.core.userdetails.UserDetailsService accountsOnly() {
    return name -> {
      throw new org.springframework.security.core.userdetails.UsernameNotFoundException(
          "Use session login");
    };
  }

  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder(11);
  }

  @Bean
  SecurityFilterChain chain(
      HttpSecurity http, JdbcTemplate db, @Value("${APP_URL:http://localhost:5173}") String origin)
      throws Exception {
    var cors = new CorsConfiguration();
    cors.setAllowedOrigins(List.of(origin));
    cors.setAllowCredentials(true);
    cors.setAllowedHeaders(List.of("X-CSRF-TOKEN", "Content-Type"));
    cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
    var source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", cors);
    return http.cors(c -> c.configurationSource(source))
        .headers(
            h ->
                h.contentSecurityPolicy(
                    c ->
                        c.policyDirectives(
                            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'"
                                + " data:; media-src 'self' blob:; object-src 'none'; base-uri"
                                + " 'self'; frame-ancestors 'none'")))
        .authorizeHttpRequests(
            a ->
                a.dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR)
                    .permitAll()
                    .requestMatchers(
                        "/",
                        "/index.html",
                        "/assets/**",
                        "/logo.svg",
                        "/*.webp",
                        "/register",
                        "/login",
                        "/forgot",
                        "/reset",
                        "/demo",
                        "/terms",
                        "/privacy",
                        "/app",
                        "/app/**",
                        "/api/v1/auth/**",
                        "/actuator/health",
                        "/v3/api-docs/**",
                        "/swagger-ui/**",
                        "/swagger-ui.html")
                    .permitAll()
                    .anyRequest()
                    .authenticated())
        .requestCache(c -> c.disable())
        .logout(l -> l.disable())
        .exceptionHandling(
            e ->
                e.authenticationEntryPoint((r, s, x) -> error(s, 401, "loginRequired"))
                    .accessDeniedHandler((r, s, x) -> error(s, 403, "forbidden")))
        .addFilterBefore(
            new OncePerRequestFilter() {
              final ConcurrentMap<String, AtomicInteger> counts = new ConcurrentHashMap<>();
              volatile long window = 0;

              protected void doFilterInternal(
                  HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                  throws ServletException, IOException {
                String path = req.getRequestURI();
                if (!path.startsWith("/api/")) {
                  chain.doFilter(req, res);
                  return;
                }
                long now = System.currentTimeMillis() / 60000;
                if (window != now) {
                  counts.clear();
                  window = now;
                }
                boolean auth = path.startsWith("/api/v1/auth/") && req.getMethod().equals("POST");
                if (counts
                        .computeIfAbsent(
                            req.getRemoteAddr() + (auth ? path : "all"), k -> new AtomicInteger())
                        .incrementAndGet()
                    > (auth ? 12 : 480)) {
                  error(res, 429, "limit");
                  return;
                }
                if (req.getContentLengthLong() > 11000000
                    || (!req.getMethod().equals("GET")
                        && !req.getMethod().equals("HEAD")
                        && req.getContentType() != null
                        && req.getContentType().startsWith("application/json")
                        && (req.getContentLengthLong() < 0
                            || req.getContentLengthLong() > 2100000))) {
                  error(res, 413, "tooLarge");
                  return;
                }
                var session = req.getSession(false);
                if (session != null && session.getAttribute("member") instanceof Member m) {
                  boolean active =
                      Boolean.TRUE.equals(
                          m.demo()
                              ? db.queryForObject(
                                  "select exists(select from demo_sessions where tenant=? and"
                                      + " expires>now())",
                                  Boolean.class,
                                  m.tenant())
                              : db.queryForObject(
                                  "select exists(select from users u join restaurant_memberships r"
                                      + " on u.id=r.member where u.id=? and u.epoch=? and"
                                      + " r.tenant=? and r.role=?)",
                                  Boolean.class,
                                  m.id(),
                                  m.epoch(),
                                  m.tenant(),
                                  m.role()));
                  if (active)
                    SecurityContextHolder.getContext()
                        .setAuthentication(
                            new UsernamePasswordAuthenticationToken(
                                m, null, List.of(new SimpleGrantedAuthority("ROLE_" + m.role()))));
                  else session.invalidate();
                }
                chain.doFilter(req, res);
              }
            },
            AnonymousAuthenticationFilter.class)
        .build();
  }

  static void error(HttpServletResponse res, int status, String code) throws IOException {
    res.setStatus(status);
    res.setContentType("application/json");
    res.getWriter().write("{\"error\":\"" + code + "\"}");
  }
}
