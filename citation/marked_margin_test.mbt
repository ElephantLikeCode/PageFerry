///|
fn marked_words(
  raw : String,
  prior : Bool,
  full : String,
  left : String,
  word : String,
  right : String,
) -> String? {
  let page = map_for(raw)
  let pos = run_offset(raw, "Quote")
  guard page.caption_ink(pos, pos + 5, prior, full, left, word, right)
    is Some((a, b)) else {
    return None
  }
  Some(raw[a:b].to_owned())
}

///|
test "only the visible words of an abbreviated replacement are underlined" {
  let part = "Measurements recorded along the eastern coast"
  let frame = part + " under the red footbridge in autumn. "
  let paper = "Figure 1. " + frame + "Quote is unchanged."
  assert_eq(
    marked_words(paper, true, frame, "", part + "…", " in autumn. "),
    Some(part),
  )
  assert_eq(
    marked_words(paper, true, frame, "", part + "…", " in spring. "),
    None,
  )
  assert_eq(
    marked_words(paper, true, frame, "", "Measurements…", " in autumn. "),
    None,
  )
  assert_eq(
    marked_words(
      paper, true, frame, "", "Measurements recorded along the east…", " in autumn. ",
    ),
    None,
  )
  assert_eq(
    marked_words(
      paper,
      true,
      frame,
      "",
      part + "…",
      " under the red footbridge in autumn. ",
    ),
    None,
  )
  assert_eq(
    marked_words(paper, false, frame, "", part + "…", " in autumn. "),
    None,
  )
  assert_eq(
    marked_words(paper, true, frame, "", "…" + part, " in autumn. "),
    None,
  )
}

///|
test "a folded line ending can support a separate, literal change" {
  let a = "Figure 7. Daily obser-\nvations from the southern sea. Quote and context."
  let frame = "Daily observations from the southern sea. "
  assert_eq(
    marked_words(
      a, true, frame, "Daily observations from the ", "southern", " sea. ",
    ),
    Some("southern"),
  )
  assert_eq(
    marked_words(a, true, frame, "…from the ", "southern", " sea. "),
    Some("southern"),
  )
  assert_eq(
    marked_words(
      a, true, frame, "Daily ", "observations", " from the southern sea. ",
    ),
    None,
  )
  // A second page with changed context must not inherit the cue.
  let other = a.replace_all(old="Daily", new="Weekly")
  assert_eq(
    marked_words(other, true, frame, "…from the ", "southern", " sea. "),
    None,
  )
  assert_eq(
    marked_words(
      a.replace_all(old="Quote", new="more Quote"),
      true,
      frame,
      "…from the ",
      "southern",
      " sea. ",
    ),
    None,
  )
  assert_eq(
    marked_words(
      a + " " + frame,
      true,
      frame,
      "…from the ",
      "southern",
      " sea. ",
    ),
    None,
  )
}

///|
test "a later excerpt after the quote keeps its literal sign and digit" {
  let full = " differs by -4.5 units between tides."
  let a = "The original Quote" + full
  assert_eq(
    marked_words(
      a, false, full, " differs by ", "-4.5", " units between tides.",
    ),
    Some("-4.5"),
  )
  assert_eq(
    marked_words(a, false, full, " differs by ", "4.5", " units between tides."),
    None,
  )
  assert_eq(
    marked_words(a, true, full, " differs by ", "-4.5", " units between tides."),
    None,
  )
  assert_eq(
    marked_words(a, false, full, " differs by ", "-4.5", " units…"),
    Some("-4.5"),
  )
  assert_eq(
    marked_words(a, false, full, " differs by ", "-4.5", " units"),
    None,
  )
  assert_eq(
    marked_words(a, false, full, " differs by ", "", " units between tides."),
    None,
  )
}

///|
test "a hidden gap, missing clause and repeated excerpt have no stroke" {
  let words = "Record from the northern instrument"
  let p = words + " during winter. " + words + " at dusk. "
  let a = p + "Quote is unchanged."
  assert_eq(marked_words(a, true, p, "…", words + "…", " at dusk. "), None)
  let b = "Reader… " + p
  assert_eq(
    marked_words(
      b + "Quote",
      true,
      b,
      "Reader… ",
      words + "…",
      " at dusk. ",
    ),
    None,
  )
  let s = "Check the relevant passage carefully. "
  let page = map_for(s + "Quote")
  for pos in [-1, 0, 50000] {
    assert_eq(
      page.caption_ink(
        pos,
        pos + 5,
        true,
        s,
        "Check the ",
        "relevant",
        " passage carefully. ",
      ),
      None,
    )
  }
}

///|
test "a long word sequence and supplementary characters preserve raw indices" {
  let s = "Tile 🌗 below the green buoy. "
  let raw = s + "Quote"
  assert_eq(
    marked_words(raw, true, s, "Tile ", "🌗", " below the green buoy. "),
    Some("🌗"),
  )
  assert_eq(
    marked_words(raw, true, s, "Tile 🌗 below ", "the green", " buoy. "),
    Some("the green"),
  )
  let s = "潮汐观测采用上一季度的数据。"
  assert_eq(
    marked_words(
      s + "Quote",
      true,
      s,
      "潮汐观测采用",
      "上一季度",
      "的数据。",
    ),
    Some("上一季度"),
  )
}
