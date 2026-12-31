package ai.talab.orders;

import static ai.talab.common.Core.*;

import ai.talab.menu.Catalog.Item;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

public class Pricing {
  public record Line(
      @NotNull UUID id,
      @Min(1) @Max(99) int qty,
      @NotNull @Size(max = 60) String size,
      @NotNull @Size(max = 20) List<@NotBlank @Size(max = 60) String> extras,
      @NotNull @Size(max = 500) String note) {}

  public record Cart(
      @NotNull @Size(max = 50) List<@NotNull @Valid Line> lines,
      @NotNull @DecimalMin("0") @Digits(integer = 7, fraction = 2) BigDecimal discount,
      @NotNull @Size(max = 1500) String notes,
      boolean priority,
      boolean allergy) {}

  public record Row(
      Line line,
      String en,
      String ar,
      BigDecimal unit,
      BigDecimal amount,
      Map<String, BigDecimal> charges) {}

  public record Bill(
      List<Row> rows,
      Cart cart,
      BigDecimal subtotal,
      BigDecimal vat,
      boolean inclusive,
      BigDecimal tax,
      BigDecimal total,
      String restaurant,
      int minutes) {}

  public static BigDecimal money(BigDecimal n) {
    return n.setScale(2, RoundingMode.HALF_UP);
  }

  public static Bill quote(
      List<Item> menu,
      Cart cart,
      BigDecimal vat,
      boolean inclusive,
      String restaurant,
      int minutes) {
    var rows = new ArrayList<Row>();
    var subtotal = BigDecimal.ZERO;
    for (Line l : cart.lines) {
      var i =
          menu.stream()
              .filter(it -> it.id().equals(l.id) && it.available())
              .findFirst()
              .orElseThrow(() -> new IllegalArgumentException("unavailable"));
      check(l.qty > 0 && l.qty <= 99, "quantity");
      BigDecimal unit =
          i.variants().isEmpty() && l.size.isEmpty() ? i.price() : i.variants().get(l.size);
      check(unit != null, "size");
      var charges = new LinkedHashMap<String, BigDecimal>();
      for (String m : l.extras) {
        var fee = i.modifiers().get(m);
        check(fee != null && charges.put(m, fee) == null, "modifier");
        unit = unit.add(fee);
      }
      var amount = money(unit.multiply(BigDecimal.valueOf(l.qty)));
      subtotal = subtotal.add(amount);
      rows.add(new Row(l, i.en(), i.ar(), money(unit), amount, charges));
    }
    var net = subtotal.subtract(cart.discount);
    check(net.signum() >= 0 && cart.discount.signum() >= 0, "discountError");
    BigDecimal hundred = BigDecimal.valueOf(100);
    var tax =
        net.multiply(vat).divide(inclusive ? hundred.add(vat) : hundred, 2, RoundingMode.HALF_UP);
    return new Bill(
        rows,
        cart,
        money(subtotal),
        vat,
        inclusive,
        tax,
        money(inclusive ? net : net.add(tax)),
        restaurant,
        minutes);
  }

  public static boolean allowed(String from, String to) {
    return to.equals("CANCELLED")
        ? List.of("NEW", "ACCEPTED", "PREPARING", "READY").contains(from)
        : to.equals(
            Map.of(
                    "NEW",
                    "ACCEPTED",
                    "ACCEPTED",
                    "PREPARING",
                    "PREPARING",
                    "READY",
                    "READY",
                    "COMPLETED")
                .get(from));
  }
}
