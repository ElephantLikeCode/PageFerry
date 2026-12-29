///|
test "one numeric edit preserves spelling and UTF-16 offsets" {
  let a = "🌊 3: −1,400.05% higher."
  let b = "🌊 3: +20.7‰ higher."
  guard @citation.number_edit(a, b) is Some(change) else {
    fail("lost the edited value")
  }
  assert_eq(change.before.start, 6)
  assert_eq(change.before.end, 16)
  assert_eq(change.after.start, 6)
  assert_eq(change.after.end, 12)
  assert_eq(change.before.text, "−1,400.05%")
  assert_eq(change.after.text, "+20.7‰")
  assert_eq(@citation.number_caption(a, b), "−1,400.05% → +20.7‰")
}

///|
test "decimal sets and grouping are recognized without compatibility folding" {
  assert_eq(
    @citation.number_caption("均值 ３．２％。", "均值 ５．２％。"),
    "３．２％ → ５．２％",
  )
  assert_eq(
    @citation.number_caption("v ٠١٢", "v ٠١٣"),
    "٠١٢ → ٠١٣",
  )
  assert_eq(
    @citation.number_caption("v 𝟙𝟚𝟛", "v 𝟙𝟚𝟜"),
    "𝟙𝟚𝟛 → 𝟙𝟚𝟜",
  )
  assert_eq(@citation.number_caption("v ⑨", "v ⑩"), "")
  assert_eq(@citation.number_caption("v ¹", "v ²"), "")
  assert_eq(@citation.number_caption("page 001", "page 1"), "001 → 1")
  assert_eq(@citation.number_caption("x 0.", "x 2."), "0 → 2")
}

///|
test "refuse nonnumeric edits, truncation and multiple simultaneous changes" {
  for
    pair in [
      ("4.2 mm", "5.2 cm"),
      ("4.2 mm", "4.2 mm"),
      ("1 and 7", "3 and 9"),
      ("not 22", "22"),
      ("3,100…", "3,200…"),
      ("a1b2", "a3b4"),
      ("A 1", "A 2 "),
      ("3", "3 1"),
      ("", "20"),
      ("p1-4", "p2-5"),
      ("3.4", "3.5,"),
      ("1".repeat(25), "1"),
      ("p ".repeat(425) + "1", "p ".repeat(425) + "2"),
      ("0 ".repeat(32) + "1", "0 ".repeat(32) + "2"),
    ] {
    assert_true(@citation.number_edit(pair.0, pair.1) is None)
  }
  assert_eq(
    @citation.number_caption("0 ".repeat(31) + "1", "0 ".repeat(31) + "2"),
    "1 → 2",
  )
  assert_eq(@citation.number_caption("−3 +4", "−3 -4"), "+4 → -4")
}

///|
test "a digit highlight includes the token but never the adjacent unit" {
  let text = "温度 −32.05% / 6"
  guard @citation.number_cover(text, 5, 6) is Some(c) else { fail("no cover") }
  assert_eq(c.text, "−32.05%")
  assert_eq(c.start, 3)
  assert_eq(c.end, 10)
  for pair in [(-1, 2), (0, 0), (6, 7), (5, 7), (3, 4), (0, 2), (13, 99)] {
    assert_true(@citation.number_cover(text, pair.0, pair.1) is None)
  }
  assert_true(@citation.number_cover("1".repeat(33), 2, 3) is None)
  assert_true(@citation.number_cover("𝟜5", 0, 1) is None)
  assert_true(@citation.number_cover("𝟜5", 1, 2) is None)
  guard @citation.number_cover("𝟜5", 0, 2) is Some(n) else {
    fail("astral digit")
  }
  assert_eq(n.text, "𝟜5")
  assert_eq(n.end, 3)
}
