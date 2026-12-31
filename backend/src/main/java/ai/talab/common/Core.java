package ai.talab.common;

import static ai.talab.common.Core.*;

import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
public class Core {
  public record Member(UUID tenant, UUID id, String role, boolean demo, int epoch)
      implements java.io.Serializable {}

  public static Member me() {
    return (Member) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
  }

  public static UUID tenant() {
    return me().tenant();
  }

  public static void check(boolean ok, String error) {
    if (!ok) throw new IllegalArgumentException(error);
  }

  public static void audit(JdbcTemplate db, String action) {
    db.update(
        "insert into audit_logs(tenant,actor,action) values(?,?,?)", tenant(), me().id(), action);
  }

  @ExceptionHandler(IllegalArgumentException.class)
  ResponseEntity<?> invalid(IllegalArgumentException e) {
    String code = e.getMessage();
    if (code == null || !code.matches("[a-zA-Z]{2,25}")) code = "invalid";
    return ResponseEntity.badRequest().body(Map.of("error", code));
  }

  @ExceptionHandler({
    MethodArgumentNotValidException.class,
    org.springframework.web.method.annotation.HandlerMethodValidationException.class,
    org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
    org.springframework.web.bind.MissingServletRequestParameterException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class,
    org.springframework.web.multipart.MultipartException.class
  })
  ResponseEntity<?> invalidBody() {
    return ResponseEntity.badRequest().body(Map.of("error", "invalid"));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<?> conflict() {
    return ResponseEntity.status(409).body(Map.of("error", "duplicate"));
  }

  @ExceptionHandler(AccessDeniedException.class)
  ResponseEntity<?> denied() {
    return ResponseEntity.status(403).body(Map.of("error", "forbidden"));
  }

  @ExceptionHandler(org.springframework.dao.EmptyResultDataAccessException.class)
  ResponseEntity<?> absent() {
    return ResponseEntity.status(404).body(Map.of("error", "missing"));
  }
}
