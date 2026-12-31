package ai.talab;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class ProductionTest {
  @Test
  void requiresExplicitDatabaseMailAndHttps() {
    var env = new MockEnvironment();
    assertThrows(IllegalStateException.class, () -> Production.validate(env));
    env.withProperty("DB_USER", "fixture")
        .withProperty("DB_PASSWORD", java.util.UUID.randomUUID().toString())
        .withProperty("DB_URL", "jdbc:postgresql://localhost/db")
        .withProperty("APP_URL", "https://example.test")
        .withProperty("MAIL_PROVIDER", "resend")
        .withProperty("SMTP_FROM", "fixture@example.test");
    assertThrows(IllegalStateException.class, () -> Production.validate(env));
    env.withProperty(
        "DB_URL",
        "jdbc:postgresql://db.example.test/app?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory");
    assertThrows(IllegalStateException.class, () -> Production.validate(env));
    env.withProperty("RESEND_API_KEY", "fixture");
    assertDoesNotThrow(() -> Production.validate(env));
    env.withProperty("APP_URL", "http://example.test");
    assertThrows(IllegalStateException.class, () -> Production.validate(env));
  }
}
