package ai.talab;

import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class Talab {
  public static void main(String[] args) {
    var app = new SpringApplication(Talab.class);
    app.addInitializers(
        context -> {
          var env = context.getEnvironment();
          if (env.matchesProfiles("prod")) Production.validate(env);
        });
    app.run(args);
  }
}
