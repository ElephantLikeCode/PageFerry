///|
test "trace across physical lines and indent but return the exact raw offsets" {
  let page = "Readings from  the\nsouthern bank. The tide was low. Quote."
  let left = "…from the "
  let right = " bank. The tide…"
  let (a, b) = @sheet.locate_edit(page, 52, 57, left, "southern", right, Before).unwrap()
  assert_eq(page[a:b].to_owned(), "southern")
  assert_eq(
    @sheet.locate_edit(page, 52, 57, left, "southern", right, After),
    None,
  )
  assert_eq(
    @sheet.locate_edit(page, 52, 57, left, "southern", right, Selected),
    None,
  )
  assert_eq(
    @sheet.locate_edit(page, 25, 44, left, "southern", right, Before),
    None,
  )
}

///|
test "preserve a negative sign, case and physical hyphen" {
  let p = "Note. Measured within -2.06 days of return."
  let a = @sheet.locate_edit(
    p,
    0,
    5,
    "Measured within ",
    "-2.06",
    " days of return.",
    After,
  ).unwrap()
  assert_eq(p[a.0:a.1].to_owned(), "-2.06")
  assert_eq(
    @sheet.locate_edit(
      p,
      0,
      5,
      "Measured within ",
      "2.06",
      " days of return.",
      After,
    ),
    None,
  )
  assert_eq(
    @sheet.locate_edit(
      p,
      0,
      5,
      "measured within ",
      "-2.06",
      " days of return.",
      After,
    ),
    None,
  )
  let old = "Note. Twelve co-\noperating schools took part."
  assert_eq(
    @sheet.locate_edit(
      old,
      0,
      5,
      "Twelve ",
      "cooperating",
      " schools took",
      After,
    ),
    None,
  )
}

///|
test "mark the closest phrase only if the full visible evidence is unique" {
  let p = "Note. Sensor 19 was in use. Sensor 19 was in use."
  assert_eq(
    @sheet.locate_edit(p, 0, 5, "Sensor ", "19", " was in use.", After),
    None,
  )
  assert_eq(@sheet.locate_edit(p, 0, 5, "", "19", "", After), None)
  assert_eq(
    @sheet.locate_edit(p, 0, 5, "Sensor ", "…19", " was in use.", After),
    None,
  )
  assert_eq(
    @sheet.locate_edit(p, 0, 5, "Sensor ", "", " was in use.", After),
    None,
  )
  assert_eq(
    @sheet.locate_edit(p, 0, 5, "Sensor ", "19", " was in use. Sensor", After),
    Some((13, 15)),
  )
}

///|
test "do not end inside an English word, a surrogate or an invisible run" {
  let p = "Note. An updated winter assessment is available."
  assert_eq(
    @sheet.locate_edit(p, 0, 5, "An updated ", "win", "ter assessment", After),
    None,
  )
  let u = "Note. The symbol is 🌘 over water."
  let (a, b) = @sheet.locate_edit(
    u,
    0,
    5,
    "The symbol is ",
    "🌘",
    " over water.",
    After,
  ).unwrap()
  assert_eq(b - a, 2)
  assert_eq(u[a:b].to_owned(), "🌘")
  assert_eq(
    @sheet.locate_edit(
      u,
      0,
      a + 1,
      "The symbol is ",
      "🌘",
      " over water.",
      After,
    ),
    None,
  )
  let invis = "Note. The symbol is \u{202e}low over water."
  assert_eq(
    @sheet.locate_edit(
      invis,
      0,
      5,
      "The symbol is ",
      "low",
      " over water.",
      After,
    ),
    None,
  )
}

///|
test "bounded CJK and mixed-script margins, multiline change" {
  let p = "批注。和昨天相比，结果显著下降了两个百分点。"
  let (u, v) = @sheet.locate_edit(
    p,
    0,
    3,
    "和昨天相比，结果",
    "显著下降",
    "了两个百分点。",
    After,
  ).unwrap()
  assert_eq(p[u:v].to_owned(), "显著下降")
  let t = "Note. A longer series does\n  not establish a cause."
  let (a, b) = @sheet.locate_edit(
    t,
    0,
    5,
    "A longer series ",
    "does not establish",
    " a cause.",
    After,
  ).unwrap()
  assert_eq(t[a:b].to_owned(), "does\n  not establish")
}
