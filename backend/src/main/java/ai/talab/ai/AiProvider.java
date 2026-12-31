package ai.talab.ai;

import static ai.talab.common.Core.*;

import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

public interface AiProvider {
  boolean enabled();

  Map<String, Object> generate(
      String system, String content, Map<String, Object> schema, String mime, byte[] file);
}
