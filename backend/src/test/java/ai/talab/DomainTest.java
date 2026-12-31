package ai.talab;

import static ai.talab.orders.Interpreter.*;
import static ai.talab.orders.Pricing.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import ai.talab.ai.Gemini;
import ai.talab.menu.Catalog.Item;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.*;
import tools.jackson.databind.json.JsonMapper;

class DomainTest {
  Item create(String en, String ar, boolean sizes) {
    return new Item(
        UUID.randomUUID(),
        en,
        ar,
        "main",
        new BigDecimal("12"),
        true,
        List.of(),
        sizes ? Map.of("Large", new BigDecimal("16")) : Map.of(),
        Map.of("Cheese", new BigDecimal("2")),
        "",
        "");
  }

  List<Item> menu =
      List.of(
          create("Chicken Shawarma", "شاورما دجاج", false),
          create("Beef Shawarma", "شاورما لحم", false),
          create("Pepsi", "بيبسي", false),
          create("Chicken Burger", "برجر دجاج", true));

  Result sample() {
    return parse("ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي", List.of(), menu);
  }

  @Test
  void arabic() {
    assertEquals("123", normalize("١٢۳"));
    assertEquals(2, sample().lines().size());
    assertTrue(sample().issues().isEmpty(), sample().toString());
    assertEquals(3, sample().lines().getFirst().qty());
    assertEquals("بدون ثوم", sample().lines().getFirst().note());
    assertEquals(2, sample().lines().getLast().qty());
  }

  @Test
  void correction() {
    var r = parse("Actually make it 2 shawarma and remove Pepsi.", sample().lines(), menu);
    assertEquals(1, r.lines().size());
    assertEquals(2, r.lines().getFirst().qty());
    assertEquals("بدون ثوم", r.lines().getFirst().note());
  }

  @Test
  void size() {
    var r = parse("two chicken burgers", List.of(), menu);
    assertFalse(r.issues().isEmpty());
    assertThrows(
        IllegalArgumentException.class,
        () ->
            quote(
                menu,
                new Cart(r.lines(), BigDecimal.ZERO, "", false, false),
                BigDecimal.TEN,
                true,
                "",
                0));
    assertEquals("Large", parse("كبير", r.lines(), menu).lines().getFirst().size());
  }

  @Test
  void reject() {
    for (String s :
        List.of("two pizzas", "2 shawarma", "100 pepsi", "0 pepsi", "-2 Pepsi", "1.5 Pepsi"))
      assertTrue(parse(s, List.of(), menu).lines().isEmpty(), s);
    assertTrue(allergy("حساسية"));
  }

  @Test
  void mixed() {
    var r = parse("أبغى ٢ Chicken Shawarma مع جبن و١ بيبسي", List.of(), menu);
    assertEquals(2, r.lines().size());
    assertEquals(List.of("Cheese"), r.lines().getFirst().extras());
    assertTrue(r.issues().isEmpty());
  }

  @Test
  void stock() {
    var item = spy(menu.get(2));
    when(item.available()).thenReturn(false);
    assertTrue(parse("Pepsi", List.of(), List.of(item)).lines().isEmpty());
  }

  @Test
  void prices() {
    var c =
        new Cart(
            List.of(new Line(menu.getFirst().id(), 2, "", List.of("Cheese"), "")),
            new BigDecimal("5"),
            "",
            false,
            false);
    var vat = new BigDecimal("15");
    var b = quote(menu, c, vat, false, "", 0);
    assertEquals("28.00", b.subtotal().toString());
    assertEquals("3.45", b.tax().toString());
    assertEquals("26.45", b.total().toString());
    assertEquals("3.00", quote(menu, c, vat, true, "", 0).tax().toString());
  }

  @Test
  void statuses() {
    assertTrue(allowed("NEW", "ACCEPTED"));
    assertFalse(allowed("NEW", "READY"));
    assertFalse(allowed("COMPLETED", "CANCELLED"));
  }

  @Test
  void schema() {
    var json = new JsonMapper();
    assertThrows(
        IllegalArgumentException.class,
        () ->
            Gemini.validate(
                json.readTree("{\"id\":\"x\",\"price\":0}"),
                json.valueToTree(Gemini.obj(Map.of("id", Gemini.STR)))));
  }
}
