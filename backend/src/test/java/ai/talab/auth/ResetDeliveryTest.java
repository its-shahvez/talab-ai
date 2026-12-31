package ai.talab.auth;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.sun.net.httpserver.HttpServer;
import java.net.*;
import org.junit.jupiter.api.Test;
import org.springframework.mail.*;
import tools.jackson.databind.json.JsonMapper;

class ResetDeliveryTest {
  @Test
  void httpsProviderContractViaLoopback() throws Exception {
    var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    var mapper = new JsonMapper();
    server.createContext(
        "/emails",
        exchange -> {
          var body = mapper.readTree(exchange.getRequestBody().readAllBytes());
          boolean ok =
              exchange.getRequestMethod().equals("POST")
                  && "Bearer fixture".equals(exchange.getRequestHeaders().getFirst("Authorization"))
                  && body.at("/to/0").asString().equals("qa@example.test")
                  && body.get("text").asString().contains("/reset#");
          exchange.sendResponseHeaders(ok ? 200 : 400, -1);
          exchange.close();
        });
    server.start();
    try {
      var smtp = mock(MailSender.class);
      var sender = new ResetDelivery(smtp, mapper, "resend", "fixture");
      sender.endpoint = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/emails");
      var msg = new SimpleMailMessage();
      msg.setFrom("sender@example.test");
      msg.setTo("qa@example.test");
      msg.setSubject("Recovery");
      msg.setText("https://example.test/reset#fixture");
      sender.send(msg);
      msg.setText("incomplete");
      assertThrows(MailSendException.class, () -> sender.send(msg));
      verifyNoInteractions(smtp);
    } finally {
      server.stop(0);
    }
  }
}
