package ai.talab.auth;

import static ai.talab.common.Core.*;

import jakarta.persistence.*;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

@Entity
@Table(name = "users")
public class User {
  @Id public UUID id;
  public String name, email, password;
  public int epoch;

  protected User() {}

  public User(String name, String email, String password) {
    this.id = UUID.randomUUID();
    this.name = name;
    this.email = email;
    this.password = password;
  }
}
