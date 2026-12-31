package ai.talab.ai;

import static ai.talab.common.Core.*;

import java.time.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class Budget {
  private final JdbcTemplate db;
  private final int global, demos, session, restaurant;

  public Budget(
      JdbcTemplate db,
      @Value("${AI_GLOBAL_DAILY_LIMIT:50}") int global,
      @Value("${DEMO_AI_DAILY_LIMIT:10}") int demos,
      @Value("${DEMO_AI_SESSION_LIMIT:2}") int session,
      @Value("${AI_DAILY_LIMIT:25}") int restaurant) {
    this.db = db;
    this.global = global;
    this.demos = demos;
    this.session = session;
    this.restaurant = restaurant;
  }

  LocalDate today() {
    return LocalDate.now(ZoneId.of("Asia/Riyadh"));
  }

  record Usage(int used, int limit, boolean available) {}

  Usage usage(LocalDate day) {
    boolean demo = me().demo();
    int used =
        demo
            ? db.queryForObject(
                "select calls from demo_sessions where tenant=? and expires>now()",
                Integer.class,
                tenant())
            : db.queryForObject(
                "select coalesce(sum(calls),0) from ai_usage where tenant=? and day=?",
                Integer.class,
                tenant(),
                day);
    int limit = demo ? session : restaurant;
    boolean shared =
        db.queryForObject(
            "select coalesce(sum(calls),0) < ? and (not ? or coalesce(sum(demos),0) < ?) from"
                + " provider_budget where day=?",
            Boolean.class,
            global,
            demo,
            demos,
            day);
    return new Usage(used, Math.max(0, limit), used < limit && shared);
  }

  // Every process locks the same daily row before reading either allowance.
  // Commit before contacting Google. A rejected provider request still costs an attempt.
  @Transactional
  public boolean reserve() {
    var day = today();
    db.update("insert into provider_budget(day) values(?) on conflict do nothing", day);
    db.queryForObject(
        "select calls from provider_budget where day=? for update", Integer.class, day);
    if (!usage(day).available()) return false;
    boolean demo = me().demo();
    if (demo) {
      if (db.update(
              "update demo_sessions set calls=calls+1 where tenant=? and expires>now() and calls<?",
              tenant(),
              session)
          != 1) return false;
    } else {
      db.update(
          "insert into ai_usage values(?,?,1) on conflict(tenant,day) do update set"
              + " calls=ai_usage.calls+1",
          tenant(),
          day);
    }
    db.update(
        "update provider_budget set calls=calls+1,demos=demos+? where day=?", demo ? 1 : 0, day);
    return true;
  }
}
