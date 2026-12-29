///|
fn printed(raw : String, pick : String) -> @citation.Passage {
  let buf = StringBuilder()
  let off : Array[Int32] = []
  let breaks = []
  let mut new_line = true
  for i in 0..<raw.length() {
    let n = raw[i].to_int()
    if n == 10 {
      new_line = true
    } else if n != 32 {
      if new_line {
        breaks.push(off.length())
      }
      new_line = false
      off.push(i)
      buf.write_string(raw[i:i + 1].to_owned())
    }
  }
  let text = buf.to_string()
  off.push(raw.length())
  let page = @citation.PrintedPage::from_layout(
    text,
    raw,
    FixedArray::makei(off.length(), i => off[i]),
    FixedArray::makei(breaks.length(), i => breaks[i]),
  ).unwrap()
  let start = text.find(pick[:]).unwrap()
  page.passage(start, start + pick.length()).unwrap()
}

///|
test "a displayed glyph and a supplementary character each give just one selectable box" {
  let offsets : FixedArray[Int32] = [0, 0, 1, 1, 3, 4]
  let page = @citation.PrintedPage::from_layout(
    "fi🌊x",
    "ﬁ🌊x",
    offsets,
    [0],
  ).unwrap()
  offsets[2] = 0
  assert_eq(page.selection(0, 2), Some("ﬁ"))
  assert_eq(page.selection(2, 4), Some("🌊"))
  assert_eq(page.selection(1, 2), None)
  assert_eq(page.selection(2, 3), None)
  assert_eq(page.selection(4, 6), None)
  assert_false(page.edge(-1))
  assert_false(page.edge(6))
  assert_true(page.edge(5))
}

///|
test "reject broken projections before comparing text" {
  let bad_offsets : Array[FixedArray[Int32]] = [
    [0, 2, 1, 3],
    [0, 1, 2, 2],
    [0, 1, 3, 3],
    [-1, 1, 2, 3],
    [0, 1, 2],
  ]
  for offsets in bad_offsets {
    assert_true(
      @citation.PrintedPage::from_layout("abc", "abc", offsets, [0]) is None,
    )
  }
  let bad_lines : Array[FixedArray[Int32]] = [[0, 0], [0, 1], [0, 3], [2], []]
  for lines in bad_lines {
    assert_true(
      @citation.PrintedPage::from_layout("fib", "ﬁb", [0, 0, 1, 2], lines)
      is None,
    )
  }
  assert_true(
    @citation.PrintedPage::from_layout("xy", "🌊", [0, 1, 2], [0]) is None,
  )
  assert_true(@citation.PrintedPage::from_layout("", "", [0], []) is None)
}

///|
test "mixed-script wrapping leaves real separators intact" {
  assert_eq(
    @citation.printed_words(" 校\n勘  3.2\nmm \t  结果\n未变"),
    "校勘 3.2 mm 结果未变",
  )
  assert_eq(@citation.printed_words("A\n股\n价\nB"), "A 股价 B")
  assert_eq(@citation.printed_words("𠀀\n文\n\n本"), "𠀀文 本")
  assert_eq(@citation.printed_words("甲 \n乙"), "甲 乙")
}

///|
test "single-sheet, paragraph and short contexts distinguish a line break from a word change" {
  let p = printed("north exit open", "exit")
  let q = printed("north\nexit open", "exit")
  let r = printed("north exit closed", "exit")
  let s = printed("northexit open", "exit")
  assert_eq(p.verify(p, SameSheet), Verified)
  assert_eq(p.verify(q, SameSheet), DifferentFrame)
  assert_eq(p.verify(q, Reflow), Verified)
  assert_eq(p.verify(q, WrapContext), Verified)
  assert_eq(p.verify(r, Bracket), DifferentFrame)
  assert_eq(p.verify(s, Reflow), DifferentFrame)
  assert_eq(p.verify(r, TextRun), TooLittleText)
  assert_eq(
    p.verify(printed("north EXIT open", "EXIT"), MatchingWindow),
    DifferentText,
  )
}

///|
test "both wings are measured, including the last letter before the window" {
  let flank = "only the long horizontal lines of the survey can be checked against this edition of the chart. "
  let long = flank + flank
  let p = printed(long + "alpha " + long, "alpha")
  let q = printed(long + "alpha " + long, "alpha")
  let r = printed(long + "alpha not " + long, "alpha")
  let s = printed(
    long +
    "alpha on ly the long horizontal lines of the survey can be checked against this edition of the chart. " +
    flank,
    "alpha",
  )
  assert_eq(p.verify(q, TextRun), Verified)
  assert_eq(p.verify(q, IntactBlock), Verified)
  assert_eq(p.verify(s, TextRun), DifferentFrame)
  assert_eq(p.verify(r, IntactBlock), TooLittleText)
  let a = printed("title one\n" + long + "alpha " + long, "alpha")
  let b = printed("title two\n" + long + "alpha " + long, "alpha")
  assert_eq(a.verify(b, MatchingWindow), DifferentFrame)
  assert_eq(a.verify(b, PassageContext), CheckRunningTitle)
  assert_eq(a.verify(a, PassageContext), Verified)
}

///|
test "do not treat every changed number as a page number" {
  let a = printed("result 53 mm\n102", "result")
  let b = printed("result 53 mm\n32", "result")
  let c = printed("result 54 mm\n32", "result")
  let d = printed("result 53 mm\n32%", "result")
  assert_eq(a.verify(b, PageNumber), Verified)
  assert_eq(a.verify(c, PageNumber), DifferentFrame)
  assert_eq(a.verify(d, PageNumber), UnsupportedPattern)
  let x = printed("12.3 Transfer limits", "Transfer")
  assert_eq(
    x.verify(printed("1.3.1 Transfer limits", "Transfer"), NumberedTitle),
    Verified,
  )
  assert_eq(
    x.verify(printed("1.3.1 Transfer limit", "Transfer"), NumberedTitle),
    DifferentFrame,
  )
  assert_eq(
    x.verify(printed("12 Transfer limits", "Transfer"), NumberedTitle),
    UnsupportedPattern,
  )
  assert_eq(
    x.verify(printed("1..2 Transfer limits", "Transfer"), NumberedTitle),
    UnsupportedPattern,
  )
}

///|
test "index leaders require three entries with the same text" {
  let a = printed("Abel ..... 11\nBlue ..... 12\nCoast ..... 13", "Blue")
  let b = printed("Abel ..... 21\nBlue . . . . . 22\nCoast ..... 23", "Blue")
  let c = printed("Abel ..... 21\nBlue ..... 22\nCoat ..... 23", "Blue")
  let d = printed("Abel ..... 21\nBlue .... 22\nCoast ..... 23", "Blue")
  assert_eq(a.verify(b, IndexEntry), Verified)
  assert_eq(a.verify(c, IndexEntry), DifferentFrame)
  assert_eq(a.verify(d, IndexEntry), DifferentFrame)
  assert_eq(
    a.verify(printed("Blue ..... 12", "Blue"), IndexEntry),
    TooLittleText,
  )
}
