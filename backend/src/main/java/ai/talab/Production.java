package ai.talab;

import java.util.*;
import org.springframework.core.env.Environment;

final class Production {
  static void validate(Environment env) {
    for (String name :
        List.of("DB_URL", "DB_USER", "DB_PASSWORD", "APP_URL", "MAIL_PROVIDER", "SMTP_FROM"))
      require(!env.getProperty(name, "").isBlank(), name);
    var url = env.getProperty("DB_URL", "");
    require(
        url.matches(
            "jdbc:postgresql://[a-zA-Z0-9.-]+(:[0-9]+)?/[a-zA-Z0-9_-]+\\?sslmode=verify-full&sslfactory=org\\.postgresql\\.ssl\\.DefaultJavaSSLFactory"),
        "DB_URL (use the verified TLS template)");
    require(
        env.getProperty("APP_URL", "").matches("https://[a-zA-Z0-9.-]+(:[0-9]+)?"),
        "APP_URL (HTTPS origin only)");
    switch (env.getProperty("MAIL_PROVIDER", "")) {
      case "resend" -> require(!env.getProperty("RESEND_API_KEY", "").isBlank(), "RESEND_API_KEY");
      case "smtp" -> {
        for (String name : List.of("SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD"))
          require(!env.getProperty(name, "").isBlank(), name);
        require(
            env.getProperty("SMTP_AUTH", Boolean.class, false)
                && env.getProperty("SMTP_TLS", Boolean.class, false),
            "SMTP_AUTH and SMTP_TLS");
      }
      default -> require(false, "MAIL_PROVIDER (resend or smtp)");
    }
    if (env.getProperty("AI_ENABLED", Boolean.class, false))
      require(!env.getProperty("GEMINI_API_KEY", "").isBlank(), "GEMINI_API_KEY");
  }

  private static void require(boolean ok, String name) {
    if (!ok) throw new IllegalStateException("Missing or invalid production setting " + name);
  }
}
