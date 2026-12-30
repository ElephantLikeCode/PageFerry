///|
test "distinguish a compound from a wrap without claiming a word boundary" {
  let a = "🌊 long-term calibration"
  let b = "🌊 long-\r\n term calibra-\ntion"
  for (source, after, side) in [(a, b, false), (b, a, true)] {
    let tips = explain_compounds(source, after)
    assert_eq(tips.length(), 2)
    assert_true(tips[0].retain)
    assert_false(tips[1].retain)
    assert_eq(tips[0].left, "long")
    assert_eq(tips[0].right, "term")
    assert_eq(tips[1].left, "calibra")
    assert_eq(tips[1].right, "tion")
    assert_eq(tips[0].offset, 7)
    for v in tips {
      assert_eq(v.in_earlier, side)
      assert_eq(b[v.offset].to_int(), 45)
    }
  }
  assert_eq(explain_compounds("🌊 long-term cali-\nbration", b).length(), 3)
  for
    invalid in [
      "🌊 long-term cali-\n\nbration", "long-term calibration", "🌊 long-term calibration.",
      "🌊 longterm calibration", "🌊 long-term recalibration", "🌊 long-term calibra-tion",
    ] {
    assert_true(explain_compounds(invalid, b).is_empty())
  }
}

///|
test "both editions can contribute breaks while a common ending is uncertain" {
  let earlier = "high-\nwater station-\nary calibra-\ntion and long-\nterm"
  let revised = "high-\nwater stationary cali-\nbration and long-term"
  let hints = explain_compounds(earlier, revised)
  assert_eq(hints.map(t => t.retain), [false, false, false, true])
  assert_eq(hints.map(t => t.in_earlier), [true, false, true, true])
  assert_eq(hints.map(t => t.left), ["station", "cali", "calibra", "long"])
  assert_eq(hints.map(t => t.right), ["ary", "bration", "tion", "term"])
}
