package ai.talab;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
class Pages {
  @GetMapping({
    "/login",
    "/register",
    "/demo",
    "/forgot",
    "/reset",
    "/privacy",
    "/terms",
    "/app",
    "/app/**"
  })
  String frontend() {
    return "forward:/index.html";
  }
}
