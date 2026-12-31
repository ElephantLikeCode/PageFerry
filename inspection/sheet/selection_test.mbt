///|
test "the printed line-end hyphen is distinct from an inferred join" {
  let old = "Two field-\nsurvey counts"
  assert_true(
    @sheet.selection_delta(old, "Two field-survey counts") is SamePrint,
  )
  assert_true(
    @sheet.selection_delta(old, "Two fieldsurvey counts") is BreakSpelling,
  )
  assert_true(@sheet.selection_delta("a re-sign", "a resign") is InspectText)
  assert_true(
    @sheet.selection_delta("a re-\nsign", "a resign") is BreakSpelling,
  )
  assert_true(
    @sheet.selection_delta("open‐\r\ning", "opening") is BreakSpelling,
  )
  assert_true(@sheet.selection_delta("opening", "open-\ning") is BreakSpelling)
  assert_true(@sheet.selection_delta("open-\ning", "open‐ing") is InspectText)
}

///|
test "qualification, value, sign and word boundaries are retained" {
  for
    (x, y) in [
      ("may change", "may not change"),
      ("30.5%", "305%"),
      ("8 μg", "8 mg"),
      ("−10", "10"),
      ("1-\n10", "110"),
      ("a-\nb", "ab"),
      ("no where", "nowhere"),
      ("de-\ncreased", "increased"),
      ("re-\nsign and re-\nset", "resign and reset"),
      ("ON", "on"),
      ("参会 2 人", "参会 3 人"),
      ("I", "Ⅰ"),
      ("a,b", "a.b"),
    ] {
    assert_true(@sheet.selection_delta(x, y) is InspectText)
    assert_true(@sheet.selection_delta(y, x) is InspectText)
  }
}

///|
test "ambiguous input never joins the matching-text group" {
  for
    s in [
      "", "  \n", "a\u{200B}b", "a\u{00AD}b", "a\u{202E}b", "a\u{00A0}b", "x\u{FFFD}",
    ] {
    assert_true(@sheet.selection_delta(s, s) is InspectText)
  }
  let buffer = StringBuilder()
  for _ in 0..<320 {
    buffer.write_char('p')
  }
  let full = buffer.to_string()
  assert_true(@sheet.selection_delta(full, full) is SamePrint)
  assert_true(@sheet.selection_delta(full + "x", full + "x") is InspectText)
}

///|
test "preserve astral characters and the presence of a separator" {
  assert_true(
    @sheet.selection_delta(
      " 第一行\n\n📝 文字 ", "第一行 📝\t文字",
    )
    is SamePrint,
  )
  assert_true(
    @sheet.selection_delta("第一行\n文字", "第一行文字")
    is InspectText,
  )
  assert_true(@sheet.selection_delta("📝 A", "🚢 A") is InspectText)
}
