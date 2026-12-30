///|
test "review quotation and the same passage in a reply" {
  let initial = "Reviewer #1 (Public Review):\nSummary:"
  let revised = "Reviewer #1 (Public review):\nSummary:"
  let quoted = "Author response:\nPublic Reviews:\n" + initial
  let result = heading_cues([initial, revised, quoted])
  assert_eq(result.length(), 3)
  assert_eq(result[0], "Reviewer #1 (Public Review):")
  assert_eq(result[1], "Reviewer #1 (Public review):")
  assert_eq(result[2], "Author response:")
  let reversed = heading_cues([initial, quoted, revised])
  assert_eq(reversed[1], "Author response:")
  assert_eq(reversed[2], result[1])
  assert_true(heading_cues([quoted, initial, revised]).is_empty())
}

///|
test "preserve literal Chinese and Latin section labels with missing evidence" {
  let names = heading_cues([
    "  第8条  \n办理流程", "第9条\r\n办理流程", "附录 A：\n办理流程",
    "",
  ])
  assert_eq(names.length(), 4)
  assert_eq(names[0], "第8条")
  assert_eq(names[1], "第9条")
  assert_eq(names[2], "附录 A：")
  assert_eq(names[3], "")
  let notes = heading_cues([
    "审稿人 2：", "作者回复\n审稿人 2：", "作者回复\n审稿人 3：",
  ])
  assert_eq(notes[1], "审稿人 2：")
  assert_eq(notes[2], "审稿人 3：")
}

///|
test "do not classify arbitrary prose, numbering, names or injected markup" {
  for
    line in [
      "Reviewer #2 asks:", "Our author response:", "Appendix 2.", "第2条中的期限",
      "Part 1..2", "Section 1.2345", "Chapter 1234", "3", "A. Li", "Author response: delete this",
      "2026 Reviewer 1", "<em>Appendix A</em>",
    ] {
    assert_true(heading_cues(["Appendix A", "Appendix B", line]).is_empty())
  }
  assert_true(heading_cues(["Section 1", "Section 2", "SECTION 2:"]).is_empty())
  assert_true(heading_cues(["", "Author response", ""]).is_empty())
  assert_true(heading_cues(["", "Appendix A", "Appendix B\n\u202e"]).is_empty())
  assert_true(heading_cues(["", "Appendix A", "Appendix B\n\u0000"]).is_empty())
}

///|
test "bounded page history, fresh headings and stable output order" {
  assert_true(heading_cues([]).is_empty())
  assert_true(heading_cues(["", "Reviewer 1"]).is_empty())
  assert_true(heading_cues(FixedArray::make(14, "Author response")).is_empty())
  let b = StringBuilder()
  for _ in 0..<4801 {
    b.write_char('a')
  }
  assert_true(
    heading_cues([b.to_string(), "Appendix A", "Appendix B"]).is_empty(),
  )
  let long = StringBuilder()
  long.write_string("Section 1")
  for _ in 0..<48 {
    long.write_string("\nx")
  }
  assert_true(heading_cues(["", long.to_string(), "Section 3"]).is_empty())
  let x = heading_cues(["", "Reviewer 2\nSection 1.1", "Chapter 5\nSection 2.1"])
  assert_eq(x[1], "Section 1.1")
  assert_eq(x[2], "Section 2.1")
}
