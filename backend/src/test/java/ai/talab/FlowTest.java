package ai.talab;

import static org.junit.jupiter.api.Assertions.*;

import ai.talab.ai.AiProvider;
import java.net.*;
import java.net.http.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.*;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.*;
import tools.jackson.databind.json.JsonMapper;

class FlowTest {
  static final String schema = "qa_" + UUID.randomUUID().toString().replace("-", "");
  static PostgreSQLContainer pg;

  static int port;
  static ConfigurableApplicationContext app;

  @BeforeAll
  static void start() {
    String url = System.getenv("TEST_DB_URL");
    var options =
        new ArrayList<>(
            List.of(
                "--server.port=0",
                "--server.address=127.0.0.1",
                "--spring.profiles.active=dev",
                "--AI_ENABLED=false",
                "--DEMO_AI_ENABLED=true",
                "--DEMO_AI_SESSION_LIMIT=1",
                "--DEMO_AI_DAILY_LIMIT=2",
                "--AI_GLOBAL_DAILY_LIMIT=3",
                "--spring.flyway.schemas=" + schema,
                "--spring.datasource.hikari.connection-init-sql=SET search_path TO " + schema));
    if (url == null) {
      pg = new PostgreSQLContainer("postgres:17-alpine");
      pg.start();
      url = pg.getJdbcUrl();
      options.add("--spring.datasource.username=" + pg.getUsername());
      options.add("--spring.datasource.password=" + pg.getPassword());
    }
    options.add("--spring.datasource.url=" + url);
    var server = new SpringApplication(Talab.class);
    server.addInitializers(
        ctx ->
            ((org.springframework.context.support.GenericApplicationContext) ctx)
                .registerBean(
                    "fixture", AiProvider.class, () -> fixture, bd -> bd.setPrimary(true)));
    app = server.run(options.toArray(String[]::new));
    port = app.getEnvironment().getRequiredProperty("local.server.port", Integer.class);
  }

  static AtomicInteger attempts = new AtomicInteger();
  static volatile String prompt;
  static final AiProvider fixture =
      new AiProvider() {
        public boolean enabled() {
          return true;
        }

        public Map<String, Object> generate(
            String system, String content, Map<String, Object> schema, String mime, byte[] file) {
          prompt = content;
          if (attempts.incrementAndGet() == 2) throw new IllegalArgumentException("provider");
          return Map.of(
              "issues",
              List.of(),
              "lines",
              List.of(
                  Map.of(
                      "id",
                      new UUID(0, 1),
                      "qty",
                      3,
                      "note",
                      "بدون ثوم",
                      "size",
                      "",
                      "extras",
                      List.of(),
                      "evidence",
                      "شاورما دجاج"),
                  Map.of(
                      "id",
                      new UUID(0, 9),
                      "qty",
                      2,
                      "note",
                      "",
                      "size",
                      "",
                      "extras",
                      List.of(),
                      "evidence",
                      "بيبسي")));
        }
      };

  @AfterAll
  static void close() {
    if (app != null) app.close();
    if (pg != null) pg.stop();
  }

  final JsonMapper json = new JsonMapper();

  class Browser {
    final HttpClient client =
        HttpClient.newBuilder()
            .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
            .build();

    JsonNode send(String method, String path, Object body, int expected) throws Exception {
      var builder =
          HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/" + path));
      if (!method.equals("GET"))
        builder
            .header("X-CSRF-TOKEN", get("auth/csrf").get("token").asString())
            .header("Content-Type", "application/json")
            .method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
      var response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
      assertEquals(
          expected,
          response.statusCode(),
          path + " " + response.body().substring(0, Math.min(120, response.body().length())));
      return json.readTree(response.body().isEmpty() ? "{}" : response.body());
    }

    JsonNode get(String p) throws Exception {
      return send("GET", p, null, 200);
    }

    JsonNode post(String p, Object b) throws Exception {
      return send("POST", p, b, 200);
    }
  }

  @Test
  void demoGuardsAndQuota() throws Exception {
    var db = app.getBean(JdbcTemplate.class);
    var a = new Browser();
    a.post("auth/demo", Map.of());
    var member = a.get("me").get("member");
    var tenant = UUID.fromString(member.get("tenant").asString());
    var msg = a.get("ai").at("/samples/0").asString();
    var key = UUID.randomUUID();
    var body =
        new HashMap<String, Object>(
            Map.of("message", msg, "consent", true, "previous", List.of(), "request", key));
    db.update(
        "insert into menu_item_aliases select id,'private-edit' from menu_items where tenant=? and"
            + " en='Pepsi'",
        tenant);
    body.put("message", msg + " custom");
    assertEquals("local", a.post("ai/parse", body).get("mode").asString());
    body.put("message", msg);
    body.put("consent", false);
    var local = a.post("ai/parse", body);
    body.put("previous", local.get("lines"));
    body.put("consent", true);
    assertEquals("local", a.post("ai/parse", body).get("mode").asString());
    a.send(
        "POST",
        "ai/translate",
        Map.of("lang", "hi", "texts", List.of("private-edit"), "consent", true),
        400);
    assertEquals(0, attempts.get());
    body.put("previous", List.of());
    var live = a.post("ai/parse", body);
    assertEquals("gemini", live.get("mode").asString());
    assertEquals(local.at("/lines/0/id"), live.at("/lines/0/id"));
    assertFalse(
        prompt.contains("private-edit")
            || prompt.contains(key.toString())
            || prompt.contains(tenant.toString())
            || prompt.contains(live.at("/lines/0/id").asString()));
    var cart =
        Map.of(
            "lines",
            live.get("lines"),
            "notes",
            "",
            "discount",
            0,
            "priority",
            false,
            "allergy",
            false);
    assertTrue(
        a.post("orders", Map.of("cart", cart, "request", key, "expected", 42, "version", 0))
            .get("assisted")
            .asBoolean());
    a.post("auth/demo", Map.of());
    assertEquals(member, a.get("me").get("member"));
    assertEquals("quota", a.post("ai/parse", body).get("mode").asString());
    var b = new Browser();
    var c = new Browser();
    b.post("auth/demo", Map.of());
    c.post("auth/demo", Map.of());
    try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
      var modes = new HashSet<String>();
      for (var f :
          pool.invokeAll(
              List.<Callable<String>>of(
                  () -> b.post("ai/parse", body).get("mode").asString(),
                  () -> c.post("ai/parse", body).get("mode").asString()))) modes.add(f.get());
      assertEquals(Set.of("quota", "recovered"), modes);
    }
    assertEquals(2, attempts.get());
    assertFalse(c.get("ai").get("available").asBoolean());
    Browser registered = new Browser();
    registered.post(
        "auth/register",
        Map.of(
            "restaurant",
            "Fixture",
            "name",
            "Owner",
            "email",
            UUID.randomUUID() + "@example.test",
            "password",
            UUID.randomUUID().toString()));
    assertTrue(registered.get("ai").get("available").asBoolean());
    // Third request has no matching product at this new tenant. Recovery still uses the final
    // global slot.
    assertEquals("recovered", registered.post("ai/parse", body).get("mode").asString());
    assertEquals("quota", registered.post("ai/parse", body).get("mode").asString());
    assertEquals(3, attempts.get());
    assertEquals(1, registered.get("ai").get("used").asInt());
    db.update("update demo_sessions set expires=now()-interval '1 minute' where tenant=?", tenant);
    a.send("GET", "me", null, 401);
    a.send("GET", "menu", null, 401);
  }

  @Test
  void csrfRequired() throws Exception {
    var req =
        HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/auth/demo"))
            .POST(HttpRequest.BodyPublishers.noBody())
            .build();
    assertEquals(
        403,
        HttpClient.newHttpClient().send(req, HttpResponse.BodyHandlers.discarding()).statusCode());
  }

  @Test
  void employeesAndIsolation() throws Exception {
    Browser a = new Browser(), b = new Browser(), c = new Browser();
    String pass = UUID.randomUUID().toString();
    for (var x : List.of(a, b))
      x.post(
          "auth/register",
          Map.of(
              "restaurant",
              "QA",
              "name",
              "Owner",
              "email",
              UUID.randomUUID() + "@example.test",
              "password",
              pass));
    var emp =
        Map.of(
            "name",
            "Test",
            "role",
            "CHEF",
            "email",
            UUID.randomUUID() + "@example.test",
            "password",
            pass);
    a.post("team", emp);
    c.post("auth/login", Map.of("email", emp.get("email"), "password", pass));
    assertEquals("CHEF", c.get("me").at("/member/role").asString());
    c.send("GET", "team", null, 403);
    c.get("kitchen");
    var item =
        new HashMap<String, Object>(
            Map.of(
                "en",
                "Rice",
                "ar",
                "رز",
                "available",
                true,
                "price",
                9,
                "category",
                "Rice",
                "modifiers",
                Map.of(),
                "variants",
                Map.of(),
                "aliases",
                List.of(),
                "description",
                "",
                "photo",
                ""));
    c.send("POST", "menu", item, 403);
    a.post("menu", item);
    assertEquals(0, b.get("menu").size());
    var id = a.get("menu").get(0).get("id").asString();
    item.put("id", id);
    item.put("price", 10);
    a.post("menu", item);
    assertEquals(10, a.get("menu").get(0).get("price").asInt());
    a.send("DELETE", "menu/" + id, Map.of(), 200);
    assertEquals(0, a.get("menu").size());
    c.post("auth/logout", Map.of());
    c.send("GET", "me", null, 401);
  }

  @Test
  void orderLifecycle() throws Exception {
    Browser a = new Browser(), b = new Browser();
    a.post("auth/demo", Map.of());
    b.post("auth/demo", Map.of());
    var result =
        a.post(
            "ai/parse",
            Map.of(
                "message",
                "ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي",
                "previous",
                List.of(),
                "consent",
                false));
    assertEquals("local", result.get("mode").asString());
    assertEquals(14, a.get("menu").size());
    var cart =
        new HashMap<String, Object>(
            Map.of(
                "lines",
                result.get("lines"),
                "notes",
                "",
                "discount",
                0,
                "priority",
                false,
                "allergy",
                false));
    var data =
        new HashMap<String, Object>(
            Map.of(
                "cart",
                cart,
                "expected",
                42,
                "version",
                0,
                "request",
                UUID.randomUUID(),
                "source",
                "gemini"));
    var o = a.post("orders", data);
    assertFalse(o.get("assisted").asBoolean());
    String path = "orders/" + o.get("id").asString();
    assertEquals(o.get("id"), a.post("orders", data).get("id"));
    assertEquals(1, a.get("kitchen").size());
    assertEquals(0, b.get("kitchen").size());
    b.send("GET", path, null, 404);
    var fixed =
        a.post(
            "ai/parse",
            Map.of(
                "message",
                "Actually make it 2 shawarma and remove Pepsi.",
                "previous",
                result.get("lines"),
                "consent",
                false));
    cart.put("lines", fixed.get("lines"));
    data.put("expected", 24);
    a.send("PUT", path, data, 200);
    assertEquals(42, a.get(path + "/revisions").at("/0/total").asInt());
    assertEquals(24, a.get(path).at("/bill/total").asInt());
    int version = 1;
    for (String status : List.of("ACCEPTED", "PREPARING", "READY", "COMPLETED")) {
      var change = Map.of("status", status, "version", version++);
      a.post(path + "/status", change);
      a.send("POST", path + "/status", change, 400);
    }
    data.put("version", version);
    a.send("PUT", path, data, 400);
    assertEquals(0, a.get("kitchen").size());
  }
}
