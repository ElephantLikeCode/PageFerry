///|
test "literal strips control, direction and separator characters, including at edges" {
  let line = "\u{202e}  A\n\nB\rC\tD\u{85}E\u{200b} F\u{061c}G\u{2066}H\u{2069}I\u{feff}"
  assert_eq(@citation.literal(line), "A B C D E F G H I")
  assert_eq(@citation.literal("\u{2028}\u{2029}  \r\n"), "")
  let long = "🌊".repeat(640)
  assert_eq(@citation.literal(long + " \n"), long)
  assert_eq(@citation.literal(long + "1"), long + "…")
  assert_eq(@citation.passage("", "before", "after"), "")
  assert_eq(@citation.passage("2", "rate ", " %"), "rate 〔2〕 %")
  let wing = "🌊".repeat(130)
  assert_eq(
    @citation.passage("中", "x" + wing, wing + "y"),
    "…" + wing + "〔中〕" + wing + "…",
  )
}

///|
test "one number can change outside an otherwise identical selection" {
  let old = @citation.passage("error", "median ", " was 3.2 mm.")
  let next = @citation.passage("error", "median ", " was 5.2 mm.")
  let row : @citation.Entry = {
    decision: Pending,
    source: { first: 1, last: -1, text: old, },
    target: Some({ first: 2, last: 3, text: next, }),
    proof: None,
    headings: None,
    visual: false,
  }
  let text = @citation.concordance([row])
  assert_true(
    text.contains(
      "待核对 1 条，确认保留 0 条，自动迁移 0 条，已跳过 0 条。",
    ),
  )
  assert_true(text.contains("### 1 · 旧版第 2 页 → 候选第 3–4 页"))
  assert_true(text.contains("数字有变　3.2 → 5.2"))
  assert_true(text.contains("    旧版　median 〔error〕 was 3.2 mm."))
  assert_true(text.contains("    候选　median 〔error〕 was 5.2 mm."))
  let unresolved = @citation.concordance([
    { ..row, headings: Some(("2024", "2026")), },
  ])
  assert_false(unresolved.contains("数字有变"))
  assert_true(unresolved.contains("    旧版页首　2024"))
}

///|
test "skipped and graphical entries do not emit annotation text" {
  let row : @citation.Entry = {
    decision: Skipped,
    source: { first: 6, last: -1, text: "secret text", },
    target: Some({ first: 42, last: -1, text: "secret target", }),
    visual: false,
    proof: Some(DateChange),
    headings: Some(("secret line", "secret new")),
  }
  let skip = @citation.concordance([row])
  assert_true(skip.contains("### 1 · 旧版第 7 页"))
  assert_false(skip.contains("secret"))
  assert_false(skip.contains("43 页"))
  assert_false(skip.contains("预印本"))
  let graphic = @citation.concordance([
    { ..row, decision: Kept, visual: true, proof: None, headings: None, },
  ])
  assert_false(graphic.contains("secret"))
  assert_true(graphic.contains("图形或非连续标记"))
}

///|
test "grouping retains original ordinals and PDF markup stays in an indented block" {
  let row : @citation.Entry = {
    decision: Kept,
    source: {
      first: 0,
      last: -1,
      text: "a\n### forged\n<script>alert(1)</script>",
    },
    target: Some({ first: 0, last: -1, text: "new", }),
    visual: false,
    proof: None,
    headings: None,
  }
  let text = @citation.concordance([
    row,
    { ..row, decision: Pending, target: None, },
    { ..row, decision: Automatic, },
  ])
  assert_true(
    text.contains(
      "## 待核对（1）\n\n### 2 · 旧版第 1 页 · 未定位",
    ),
  )
  assert_true(
    text.contains(
      "## 确认保留（1）\n\n### 1 · 旧版第 1 页 → 新版第 1 页",
    ),
  )
  assert_true(
    text.contains("## 自动迁移（1）\n\n### 3 · 旧版第 1 页"),
  )
  assert_true(text.contains("\n    旧版　a ### forged <script>"))
  assert_false(text.contains("\n### forged"))
  assert_false(text.contains("\n<script>"))
}

///|
test "no arbitrary user-supplied evidence or carry-over to a different candidate" {
  assert_true(
    @citation.evidence("folio_sequence", true, false) is Some(Sequence),
  )
  assert_true(@citation.evidence("folio_sequence", false, true) is None)
  assert_true(@citation.evidence("untrusted", true, true) is None)
  for
    kind in [
      "folio_imprint", "folio_print", "folio_dateline", "folio_publication",
    ] {
    assert_true(@citation.evidence(kind, true, true) is Some(_))
    assert_true(@citation.evidence(kind, false, true) is None)
    assert_true(@citation.evidence(kind, true, false) is None)
  }
}
