package ai.talab.menu;

import static ai.talab.common.Core.*;

import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.io.*;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import javax.imageio.ImageIO;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/menu")
public class Catalog {
  final JdbcTemplate db;

  public Catalog(JdbcTemplate db) {
    this.db = db;
  }

  public record Item(
      UUID id,
      @NotBlank @Size(max = 100) String en,
      @NotBlank @Size(max = 100) String ar,
      @NotBlank @Size(max = 60) String category,
      @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 2) BigDecimal price,
      boolean available,
      @NotNull @Size(max = 30) List<@NotBlank @Size(max = 100) String> aliases,
      @NotNull @Size(max = 20)
          Map<
                  @NotBlank @Size(max = 60) String,
                  @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 2) BigDecimal>
              variants,
      @NotNull @Size(max = 20)
          Map<
                  @NotBlank @Size(max = 60) String,
                  @NotNull @DecimalMin("0") @Digits(integer = 6, fraction = 2) BigDecimal>
              modifiers,
      @NotNull @Size(max = 500) String description,
      @NotNull @Size(max = 300000) String photo) {}

  public static void image(String s) {
    if (s.isEmpty() || s.matches("/([0-9]|1[0-3])\\.webp")) return;
    try {
      check(s.startsWith("data:image/jpeg;base64,"), "image");
      byte[] bytes = Base64.getDecoder().decode(s.substring(23));
      try (var in = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
        var reader = ImageIO.getImageReaders(in).next();
        try {
          reader.setInput(in);
          check(
              reader.getFormatName().equalsIgnoreCase("jpeg")
                  && reader.getWidth(0) <= 1024
                  && reader.getHeight(0) <= 1024,
              "image");
          reader.read(0);
        } finally {
          reader.dispose();
        }
      }
    } catch (Exception e) {
      throw new IllegalArgumentException("image");
    }
  }

  @GetMapping
  @PreAuthorize("!hasRole('CHEF')")
  public List<Item> all() {
    return list(tenant());
  }

  public List<Item> list(UUID t) {
    Map<UUID, Item> rows = new LinkedHashMap<>();
    db.query(
        "select m.*,c.name from menu_items m join menu_categories c on c.id=m.category where"
            + " m.tenant=? and not archived order by m.created",
        r -> {
          var id = r.getObject("id", UUID.class);
          rows.put(
              id,
              new Item(
                  id,
                  r.getString("en"),
                  r.getString("ar"),
                  r.getString("name"),
                  r.getBigDecimal("price"),
                  r.getBoolean("available"),
                  new ArrayList<>(),
                  new LinkedHashMap<>(),
                  new LinkedHashMap<>(),
                  r.getString("description"),
                  r.getString("photo")));
        },
        t);
    for (String table : List.of("menu_item_aliases", "menu_variants", "modifiers")) {
      db.query(
          "select x.* from "
              + table
              + " x join menu_items m on x.item=m.id where m.tenant=? and not archived order by"
              + " x.name",
          r -> {
            Item i = rows.get(r.getObject("item"));
            if (i == null) return;
            if (table.equals("menu_item_aliases")) i.aliases.add(r.getString("name"));
            else
              (table.equals("modifiers") ? i.modifiers : i.variants)
                  .put(r.getString("name"), r.getBigDecimal("price"));
          },
          t);
    }
    return List.copyOf(rows.values());
  }

  @PostMapping
  @PreAuthorize("hasAnyRole('OWNER','MANAGER')")
  @Transactional
  public void save(@RequestBody @Valid Item item) {
    write(tenant(), item);
    audit(db, "menu " + item.en);
  }

  public record Batch(@NotEmpty @Size(max = 100) List<@NotNull @Valid Item> items) {}

  @PostMapping("/import")
  @PreAuthorize("hasAnyRole('OWNER','MANAGER')")
  @Transactional
  public void batch(@RequestBody @Valid Batch b) {
    for (var i : b.items) {
      check(i.id == null, "invalid");
      write(tenant(), i);
    }
    audit(db, "import " + b.items.size());
  }

  @DeleteMapping("/{id}")
  @PreAuthorize("hasAnyRole('OWNER','MANAGER')")
  @Transactional
  public void archive(@PathVariable UUID id) {
    check(
        db.update(
                "update menu_items set archived=true,photo='' where id=? and tenant=? and not"
                    + " archived",
                id,
                tenant())
            == 1,
        "missing");
    audit(db, "archive " + id);
  }

  void write(UUID t, Item i) {
    image(i.photo);
    UUID cat =
        db.queryForObject(
            "insert into menu_categories(tenant,name) values(?,?) on conflict(tenant,name) do"
                + " update set name=excluded.name returning id",
            UUID.class,
            t,
            i.category.trim());
    UUID id = i.id == null ? UUID.randomUUID() : i.id;
    if (i.id == null)
      db.update(
          "insert into menu_items(id,tenant,en,ar,category,price,available,description,photo)"
              + " values(?,?,?,?,?,?,?,?,?)",
          id,
          t,
          i.en.trim(),
          i.ar.trim(),
          cat,
          i.price,
          i.available,
          i.description,
          i.photo);
    else
      check(
          db.update(
                  "update menu_items set"
                      + " en=?,ar=?,category=?,price=?,available=?,description=?,photo=? where"
                      + " tenant=? and id=? and not archived",
                  i.en.trim(),
                  i.ar.trim(),
                  cat,
                  i.price,
                  i.available,
                  i.description,
                  i.photo,
                  t,
                  id)
              == 1,
          "missing");
    for (String table : List.of("menu_item_aliases", "menu_variants", "modifiers"))
      db.update("delete from " + table + " where item=?", id);
    for (var alias : i.aliases)
      db.update("insert into menu_item_aliases values(?,?)", id, alias.trim());
    i.variants.forEach((n, p) -> db.update("insert into menu_variants values(?,?,?)", id, n, p));
    i.modifiers.forEach((n, p) -> db.update("insert into modifiers values(?,?,?)", id, n, p));
  }

  public void seed(UUID t) {
    for (var item : samples()) write(t, item);
  }

  public static List<Item> samples() {
    var result = new ArrayList<Item>();
    String[] menu = {
      "Chicken Shawarma|شاورما دجاج|12|Shawarma|chicken shawarma wrap,شاورما فراخ,شاورما الدجاج",
      "Beef Shawarma|شاورما لحم|14|Shawarma|meat shawarma,شاورما اللحم",
      "Arabic Shawarma|شاورما عربي|21|Shawarma|شاورما عربية",
      "Chicken Burger|برجر دجاج|16|Burgers|برغر دجاج",
      "Beef Burger|برجر لحم|18|Burgers|برغر لحم",
      "French Fries|بطاطس|6|Sides|fries,بطاط,بطاطس مقلية",
      "Falafel Sandwich|ساندويتش فلافل|5|Sandwiches|falafel,فلافل",
      "Chicken Kabsa|كبسة دجاج|25|Rice|kabsa,كبسة",
      "Pepsi|بيبسي|3|Drinks|ببسي",
      "Water|ماء|1|Drinks|موية,مويه,مياه",
      "Mango Juice|عصير مانجو|10|Drinks|مانجو",
      "Fresh Orange Juice|عصير برتقال|9|Drinks|orange juice,عصير برتقال طازج",
      "Karak Tea|شاي كرك|4|Drinks|karak,كرك",
      "Arabic Coffee|قهوة عربية|7|Drinks|قهوة سعودي"
    };
    int n = 0;
    for (String row : menu) {
      var a = row.split("\\|");
      var price = new BigDecimal(a[2]);
      result.add(
          new Item(
              null,
              a[0],
              a[1],
              a[3],
              price,
              true,
              List.of(a[4].split(",")),
              a[3].equals("Burgers")
                  ? Map.of(
                      "Small",
                      price,
                      "Medium",
                      price.add(BigDecimal.TWO),
                      "Large",
                      price.add(BigDecimal.valueOf(4)))
                  : Map.of(),
              n < 5 ? Map.of("Cheese", BigDecimal.TWO) : Map.of(),
              "",
              "/" + n++ + ".webp"));
    }
    return List.copyOf(result);
  }
}
