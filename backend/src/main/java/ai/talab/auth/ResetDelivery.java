package ai.talab.auth;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.*;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
class ResetDelivery {
  private final MailSender smtp;
  private final ObjectMapper json;
  private final String provider, key;
  private final HttpClient client =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
  URI endpoint = URI.create("https://api.resend.com/emails");

  ResetDelivery(
      MailSender smtp,
      ObjectMapper json,
      @Value("${MAIL_PROVIDER:smtp}") String provider,
      @Value("${RESEND_API_KEY:}") String key) {
    this.smtp = smtp;
    this.json = json;
    this.provider = provider;
    this.key = key;
  }

  void send(SimpleMailMessage message) {
    if (provider.equals("smtp")) {
      smtp.send(message);
      return;
    }
    try {
      if (!provider.equals("resend") || key.isBlank()) throw new IllegalStateException();
      var body =
          Map.of(
              "from",
              message.getFrom(),
              "to",
              message.getTo(),
              "subject",
              message.getSubject(),
              "text",
              message.getText());
      var request =
          HttpRequest.newBuilder(endpoint)
              .timeout(Duration.ofSeconds(10))
              .header("Authorization", "Bearer " + key)
              .header("Content-Type", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
              .build();
      var response = client.send(request, HttpResponse.BodyHandlers.discarding());
      if (response.statusCode() / 100 == 2) return;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    } catch (Exception ignored) {
      /* Exclude mail bodies and headers from diagnostics. */
    }
    throw new MailSendException("Reset delivery failed");
  }
}
