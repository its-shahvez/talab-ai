package ai.talab.ai;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.net.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class GeminiTest {
  @Test
  void nestedArraysKeepServerSideLimits() {
    var mapper = new JsonMapper();
    var schema = Gemini.array(Gemini.obj(Map.of("extras", Gemini.array(Gemini.STR))));
    assertFalse(mapper.writeValueAsString(schema).contains("maxItems"));
    var oversized = List.of(Map.of("extras", Collections.nCopies(51, "Cheese")));
    assertThrows(
        IllegalArgumentException.class,
        () -> Gemini.validate(mapper.valueToTree(oversized), mapper.valueToTree(schema)));
  }

  @Test
  void exclusionsAndScriptsSurviveTranslation() {
    var src = "شاورما دجاج بدون ثوم";
    assertFalse(Assistant.validTranslation(src, "چکن شاورما بےسن لہسن", "ur"));
    assertFalse(Assistant.validTranslation(src, "শাওয়ারমা দিজাজ বদুনা থুম", "bn"));
    assertFalse(Assistant.validTranslation(src, "चिकन शاورमा बिना लहसुन", "hi"));
    assertFalse(Assistant.validTranslation("٢ بطاطس", "3 fries", "en"));
    assertFalse(Assistant.validTranslation("ضع الصلصة في علبة منفصلة", "सास अलग रखें", "hi"));
    assertTrue(Assistant.validTranslation("ضع الصلصة في علبة منفصلة", "सॉस अलग रखें", "hi"));
    assertTrue(Assistant.validTranslation(src, "চিকেন শাওয়ারমা রসুন ছাড়া", "bn"));
    assertTrue(Assistant.validTranslation(src, "لہسن کے بغیر چکن شاورما", "ur"));
  }

  @Test
  void timeoutAndStructuredResponse() throws Exception {
    var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/",
        exchange -> {
          exchange.getRequestBody().readAllBytes();
          if (exchange.getRequestURI().toString().contains("slow"))
            try {
              Thread.sleep(2000);
            } catch (InterruptedException ignored) {
            }
          byte[] body =
              "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"{\\\"text\\\":\\\"test\\\"}\"}]}}]}"
                  .getBytes();
          exchange.sendResponseHeaders(200, body.length);
          exchange.getResponseBody().write(body);
          exchange.close();
        });
    server.start();
    try {
      var ai = new Gemini(new JsonMapper());
      ai.on = true;
      ai.key = "fixture";
      // The first send also initializes the JDK HTTP client on slower machines.
      ai.timeout = 10;
      ai.model = "fast";
      ai.base = "http://127.0.0.1:" + server.getAddress().getPort() + "/";
      var schema = Gemini.obj(Map.of("text", Gemini.STR));
      assertEquals("test", ai.generate("", "", schema, null, null).get("text"));
      ai.model = "slow";
      ai.timeout = 1;
      assertThrows(IllegalArgumentException.class, () -> ai.generate("", "", schema, null, null));
    } finally {
      server.stop(0);
    }
  }
}
