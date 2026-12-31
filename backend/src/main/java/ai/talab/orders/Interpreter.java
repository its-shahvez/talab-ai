package ai.talab.orders;

import static ai.talab.common.Core.*;
import static ai.talab.orders.Pricing.*;

import ai.talab.menu.Catalog.Item;
import jakarta.validation.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.text.Normalizer;
import java.time.*;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.*;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

public class Interpreter {
  public record Problem(String en, String ar) {}

  public record Result(List<Line> lines, List<Problem> issues, boolean allergy, String mode) {}

  public static String normalize(String text) {
    String s =
        Normalizer.normalize(text, Normalizer.Form.NFKC)
            .toLowerCase(Locale.ROOT)
            .replaceAll("[أإآ]", "ا")
            .replace('ى', 'ي')
            .replace('ة', 'ه')
            .replaceAll("[\\u064B-\\u065Fـ]", "");
    StringBuilder b = new StringBuilder();
    for (char c : s.toCharArray())
      b.append(Character.isDigit(c) ? Character.forDigit(Character.digit(c, 10), 10) : c);
    return b.toString().replaceAll("\\s+", " ").strip();
  }

  public static boolean allergy(String text) {
    return Pattern.compile("allerg|anaphyla|حساس|تحسس", Pattern.CASE_INSENSITIVE)
        .matcher(text)
        .find();
  }

  static final String[][] nums = {
    {"one", "واحد", "واحده"},
    {"two", "اثنين", "اثنان", "ثنتين"},
    {"three", "ثلاث", "ثلاثه"},
    {"four", "اربع", "اربعه"},
    {"five", "خمس", "خمسه"},
    {"six", "ست", "سته"},
    {"seven", "سبع", "سبعه"},
    {"eight", "ثمان", "ثمانيه"},
    {"nine", "تسع", "تسعه"},
    {"ten", "عشر", "عشره"}
  };

  static String digits(String s) {
    for (int n = 0; n < nums.length; n++)
      s = s.replaceAll("(?U)\\b(" + String.join("|", nums[n]) + ")\\b", "" + (n + 1));
    return s.replaceAll("(?<=\\d)(?=\\p{L})", " ");
  }

  static Stream<String> names(Item i) {
    return Stream.concat(Stream.of(i.en(), i.ar()), i.aliases().stream())
        .map(Interpreter::normalize);
  }

  static boolean contains(String s, String key) {
    return (" " + s + " ").contains(" " + key + " ");
  }

  static String option(String s) {
    return normalize(s)
        .replaceAll("صغيره?", "small")
        .replaceAll("وسط|متوسطه?", "medium")
        .replaceAll("كبيره?", "large")
        .replaceAll("جبنه?", "cheese");
  }

  static String variant(Item item, String s) {
    return item.variants().keySet().stream()
        .filter(x -> contains(option(s), option(x)))
        .findFirst()
        .orElse("");
  }

  static boolean close(String a, String b) {
    if (a.length() < 5 || a.length() != b.length()) return false;
    int diff = 0;
    for (int j = 0; j < a.length(); j++) if (a.charAt(j) != b.charAt(j)) diff++;
    return diff == 1;
  }

  public static Result parse(String message, List<Line> previous, List<Item> menu) {
    var lines = new ArrayList<>(previous);
    var issues = new ArrayList<Problem>();
    String input =
        normalize(message)
            .replaceAll("(?U)\\b(ابغى|ابغي|بغيت|ودي|عايز|ممكن|ابا)\\b", "ابي")
            .replaceAll(
                "(?<=\\s)و(?=\\d|اثنين|ثلاث|اربع|خمس|بيبسي|بطاط|شاورما|عصير|مويه|موية|ماء|برجر|شاي|كبسه|فلافل|احذف|شيل)",
                "و ");
    input =
        digits(input)
            .replaceAll("(?U)\\bburgers\\b", "burger")
            .replaceAll("(?U)\\bshawarmas\\b", "shawarma")
            .replaceAll("(?U)\\bpepsis\\b", "pepsi");
    boolean correction = input.matches(".*(actually|make it|instead|خلي|عدل|بدل).*");
    for (String fragment : input.split("(?U)\\s*(?:[,،;+]|\\band\\b|\\bو\\b|\\bplus\\b)\\s*")) {
      String s = fragment.replaceAll("[!?؟]|[.]+$", "").strip();
      if (s.matches(".*(?:-\\d|\\d[.٫]\\d).*")) {
        issues.add(
            new Problem(
                "Please enter a whole quantity from 1 to 99.", "أدخل عدداً صحيحاً بين ١ و٩٩."));
        continue;
      }
      if (s.isBlank() || s.equals("actually")) continue;
      boolean remove = s.matches("(?U).*\\b(remove|cancel|delete|شيل|الغ|احذف)\\b.*");
      var num = Pattern.compile("(?U)\\b\\d+\\b").matcher(s);
      int qty = num.find() ? Integer.parseInt(num.group().length() > 3 ? "100" : num.group()) : 1;
      if (qty < 1 || qty > 99) {
        issues.add(new Problem("How many? Choose 1–99.", "كم العدد؟ من ١ إلى ٩٩"));
        continue;
      }
      int best = 0;
      var candidates = new LinkedHashMap<Item, String>();
      for (Item i : menu)
        for (String key : names(i).toList()) {
          if (contains(s, key) && key.length() >= best) {
            if (key.length() > best) candidates.clear();
            best = key.length();
            candidates.put(i, key);
          }
        }
      String simple =
          s.replaceAll(
                  "(?U)\\b(i|want|would|like|please|a|an|remove|cancel|delete|actually|make|it|instead|add|ابي|ابغي|ابغى|اريد|لو|سمحت|عطني|حط|شيل|احذف|خليها|خليه|عدل|اضف|عدد|\\d+)\\b",
                  " ")
              .replaceAll("\\s+", " ")
              .strip();
      if (candidates.isEmpty()) {
        var prior =
            menu.stream()
                .filter(i -> previous.stream().anyMatch(l -> i.id().equals(l.id())))
                .toList();
        var sizes = prior.stream().filter(i -> !variant(i, s).isEmpty()).toList();
        if (sizes.size() == 1 && option(simple).equals(option(variant(sizes.getFirst(), s)))) {
          var i = sizes.getFirst();
          lines.replaceAll(
              l ->
                  l.id().equals(i.id())
                      ? new Line(l.id(), l.qty(), variant(i, s), l.extras(), l.note())
                      : l);
          continue;
        }
        if (!simple.isBlank())
          for (Item i : menu)
            if (names(i).anyMatch(n -> contains(n, simple))) candidates.put(i, simple);
        if (candidates.size() > 1 && prior.stream().filter(candidates::containsKey).count() == 1)
          candidates.keySet().retainAll(prior);
        if (candidates.size() == 1
            && prior.contains(candidates.keySet().iterator().next())
            && (remove || correction)) best = 1;
      }
      if (candidates.isEmpty()) {
        var fuzzy = menu.stream().filter(i -> names(i).anyMatch(n -> close(n, simple))).findFirst();
        issues.add(
            fuzzy
                .map(i -> new Problem("Did you mean " + i.en() + "?", "هل تقصد " + i.ar() + "؟"))
                .orElse(
                    new Problem(
                        "No match for “" + fragment + "”. Which menu item?",
                        "لا يوجد تطابق لـ «" + fragment + "». أي صنف تقصد؟")));
        continue;
      }
      if (candidates.size() != 1 || best == 0) {
        issues.add(
            new Problem(
                "Which item? "
                    + candidates.keySet().stream()
                        .map(Item::en)
                        .limit(4)
                        .collect(Collectors.joining(" / ")),
                "أي صنف؟ "
                    + candidates.keySet().stream()
                        .map(Item::ar)
                        .limit(4)
                        .collect(Collectors.joining(" / "))));
        continue;
      }
      var item = candidates.keySet().iterator().next();
      if (!item.available()) {
        issues.add(
            new Problem(
                item.en() + " is unavailable. Another choice?",
                item.ar() + " غير متوفر. هل ترغب بصنف آخر؟"));
        continue;
      }
      if (remove) {
        lines.removeIf(l -> l.id().equals(item.id()));
        continue;
      }
      String size = variant(item, s);
      var extras =
          item.modifiers().keySet().stream()
              .filter(
                  x ->
                      contains(option(s), option(x))
                          && !option(s)
                              .matches(".*(no |without |بدون )" + Pattern.quote(option(x)) + ".*"))
              .toList();
      String note = simple.replace(candidates.get(item), "").strip();
      if (!size.isBlank())
        note =
            note.replaceAll(
                    "small|medium|large|صغيره?|وسط|كبيره?|" + Pattern.quote(normalize(size)), "")
                .strip();
      if (note.length() > 500) {
        issues.add(new Problem("Please shorten instructions", "يرجى اختصار الملاحظات"));
        continue;
      }
      if ((note.matches("^(extra |with |مع |زياده |اضافه |cheese|جبن).*") && extras.isEmpty())
          || (!note.isBlank()
              && !note.matches(
                  "^(no |without |بدون |من غير |extra |with |مع |زياده |اضافه"
                      + " |حار|spicy|allerg|حساس|cheese|جبن).*")
              && extras.isEmpty()))
        issues.add(new Problem("Please clarify “" + note + "”", "يرجى توضيح «" + note + "»"));
      if (correction && note.isBlank() && extras.isEmpty()) {
        var priorLine = previous.stream().filter(l -> l.id().equals(item.id())).findFirst();
        if (priorLine.isPresent()) {
          note = priorLine.get().note();
          extras = priorLine.get().extras();
          if (size.isEmpty()) size = priorLine.get().size();
        }
      }
      if (correction || previous.stream().anyMatch(l -> l.id().equals(item.id())))
        lines.removeIf(l -> l.id().equals(item.id()));
      lines.add(new Line(item.id(), qty, size, extras, note));
    }
    for (Line l : lines)
      menu.stream()
          .filter(i -> i.id().equals(l.id()) && !i.variants().isEmpty() && l.size().isBlank())
          .forEach(
              i ->
                  issues.add(
                      new Problem(
                          "Which size for " + i.en() + "?",
                          "ما الحجم المطلوب لـ " + i.ar() + "؟")));
    return new Result(lines, issues, allergy(message), "local");
  }
}
