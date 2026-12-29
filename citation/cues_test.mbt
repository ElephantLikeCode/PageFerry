///|
test "negation insertion retains the offsets in the original framed excerpts" {
  let a = "The difference was 〔significant after adjustment〕."
  let b = "The difference was not 〔significant after adjustment〕."
  let v = @citation.cue_edit(a, b).unwrap()
  assert_true(v.kind is Negation)
  assert_eq(v.before.first, 19)
  assert_eq(v.before.last, 19)
  assert_eq(v.after.first, 19)
  assert_eq(v.after.last, 22)
  assert_eq(v.after.text, "not")
  assert_eq(@citation.cue_caption(a, b), "否定词有变　新增 not")
  assert_eq(@citation.cue_caption(b, a), "否定词有变　删除 not")
  assert_eq(
    @citation.cue_caption(
      "入组条件符合要求", "入组条件不符合要求",
    ),
    "否定词有变　新增 不",
  )
  assert_eq(
    @citation.cue_caption("检测到应答", "未检测到应答"),
    "否定词有变　新增 未",
  )
  assert_eq(
    @citation.cue_caption(
      "It was done with notice", "It was done without notice",
    ),
    "否定词有变　with → without",
  )
  assert_eq(
    @citation.cue_caption("We can exclude it.", "We cannot exclude it."),
    "否定词有变　can → cannot",
  )
}

///|
test "the review does not describe idioms, substring edits or simultaneous changes as reversals" {
  for
    (a, b) in [
      ("This is clear.", "This is not only clear."),
      ("This is clear.", "This is noticeably clear."),
      ("A post-test.", "A post-not-test."),
      ("No. 2 and No. 3", ". 2 and No. 3"),
      ("The index is high.", "The index was not high."),
      ("Value 〔3.1〕 is valid", "Value 〔3.2〕 is not valid"),
      ("The plot works.", "The plot works.\u{202e}not"),
      ("It is valid…", "It is not valid…"),
      ("results", "not_results"),
      ("cannot", "can"),
      ("a".repeat(851), "not " + "a".repeat(851)),
      ("only", "not only"),
      ("仅比较两组", "不仅比较两组"),
      ("知情", "未知情"),
      ("识别", "识别。"),
    ] {
    assert_eq(@citation.cue_edit(a, b), None)
  }
}

///|
test "literal bounds require a number and ignore equivalent comparator spellings" {
  for
    (a, b) in [
      ("p < 0.05", "p ≤ 0.05"),
      ("比例≥10%", "比例<10%"),
      ("4 = k", "4 != k"),
    ] {
    assert_true(@citation.cue_edit(a, b).unwrap().kind is Comparator)
  }
  assert_eq(@citation.cue_caption("p <= 0.05", "p ≤ 0.05"), "")
  assert_eq(@citation.cue_caption("a>b", "a<b"), "")
  assert_eq(@citation.cue_caption("value < 5", "value <= 7"), "")
  assert_eq(
    @citation.cue_caption("p > 0.05", "p ≤ 0.05"),
    "比较符有变　> → ≤",
  )
}

///|
test "keep units case-sensitive and separate them from quantities and variable names" {
  for
    (x, y) in [
      ("mW", "MW"),
      ("g", "mg"),
      ("ms", "s"),
      ("Pa", "kPa"),
      ("升", "毫升"),
      ("cm", "mm"),
      ("厘米", "毫米"),
      ("米", "毫米"),
      ("Hz", "kHz"),
      ("MB", "MiB"),
      ("µg", "mg"),
      ("℃", "°F"),
      ("%", "‰"),
      ("m²", "m³"),
    ] {
    let a = "观测值为 9.4 " + x + "。"
    let b = "观测值为 9.4 " + y + "。"
    let edit = @citation.cue_edit(a, b).unwrap()
    assert_true(edit.kind is UnitSymbol)
    assert_eq(edit.before.text, x)
    assert_eq(edit.after.text, y)
    assert_eq(@citation.cue_caption(a, b), "单位有变　" + x + " → " + y)
  }
  assert_eq(@citation.cue_caption("5 μm", "5 µm"), "")
  assert_eq(@citation.cue_caption("5 ℃", "5 °C"), "")
  assert_eq(@citation.cue_caption("3.2 m", "3.3 m"), "")
  assert_eq(@citation.cue_caption("index m", "index s"), "")
  assert_eq(@citation.cue_caption("index 5 tag", "index 5 foo"), "")
  assert_eq(
    @citation.cue_caption("〔12〕 min", "〔12〕 ms"),
    "单位有变　min → ms",
  )
}

///|
test "conditions are evidence only and do not require a language model" {
  assert_eq(
    @citation.cue_caption("You may apply.", "You must apply."),
    "要求用词有变　may → must",
  )
  assert_eq(
    @citation.cue_caption(
      "参与者可以退出。", "参与者必须退出。",
    ),
    "要求用词有变　可以 → 必须",
  )
  assert_eq(@citation.cue_caption("They may sign.", "They may sign."), "")
  assert_eq(@citation.cue_caption("They MAY sign.", "They may sign."), "")
  assert_eq(
    @citation.cue_caption("They MUST sign.", "They may sign."),
    "要求用词有变　MUST → may",
  )
  let edit = @citation.cue_edit("📐 4 cm", "📐 4 mm").unwrap()
  assert_eq(edit.before.first, 5)
  assert_eq(edit.before.last, 7)
}
