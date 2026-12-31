///|
test "review bibliography and its copy in a reply are different addresses" {
  let a = @chapters.chapters([
    ["Reviewer #3 (Public Review):", "A report"],
    ["References:", "A cited work"],
    ["A second cited work"],
  ]).unwrap()
  let b = @chapters.chapters([
    ["Author response:", "Public Reviews:"],
    ["Reviewer #3 (Public Review):", "Text", "References:"],
    ["A cited work", "A second cited work"],
  ]).unwrap()
  let hop = a.compare_lists(1, 1, b, 2, 0).unwrap()
  assert_true(hop.entering_reply)
  assert_eq(hop.before.map(t => t.page), [0, 1])
  assert_eq(hop.after.map(t => t.page), [0, 1, 1])
  assert_eq(hop.after.map(t => t.line), [0, 0, 2])
  // The new information is not a selectable report.
  assert_eq(a.place(1, 1), None)
  assert_eq(b.place(2, 0).unwrap().part, @chapters.AfterReply)
  let back = b.compare_lists(2, 1, a, 2, 0).unwrap()
  assert_false(back.entering_reply)
  assert_eq(back.before, hop.after)
  assert_eq(back.after, hop.before)
  assert_true(a.compare_lists(1, 0, b, 2, 1) is None)
  assert_true(a.compare_lists(1, 1, b, 1, 2) is None)
  assert_true(a.compare_lists(1, -1, b, 2, 1) is None)
  assert_true(a.compare_lists(1, 1, b, 9, 0) is None)
}

///|
test "same-side lists do not create a conflict" {
  let book = @chapters.chapters([
    ["Reviewer #3:", "References", "Entry"],
    ["Reviewer #4:", "Bibliography", "New entry"],
    ["Author response:", "Reviewer #4:", "References", "Entry"],
    ["Reviewer #3:", "Bibliography", "New entry"],
  ]).unwrap()
  assert_true(book.compare_lists(0, 2, book, 1, 2) is None)
  assert_true(book.compare_lists(2, 3, book, 3, 2) is None)
  assert_true(book.compare_lists(1, 2, book, 3, 2) is Some(_))
}

///|
test "a paper bibliography or an ordinary sentence has no reviewer parent" {
  let reply = @chapters.chapters([
    ["Author response", "Reviewer #2", "References", "Entry"],
  ]).unwrap()
  for
    title in [
      "Public reviews:", "Reviewer #2 asks for a citation", "Editors", "Author response:",
      "Reviewer #2 (Recommendations for the authors):", "References", "Response to reviewer #2",
      "Reviewer #2\u{202E}",
    ] {
    let a = @chapters.chapters([[title, "References", "Entry"]]).unwrap()
    assert_true(a.compare_lists(0, 2, reply, 0, 3) is None)
  }
  for
    name in [
      "References from the first edition", "The bibliography", "References\u{2069}",
      "",
    ] {
    let a = @chapters.chapters([["Reviewer #2", name, "Entry"]]).unwrap()
    assert_true(a.compare_lists(0, 2, reply, 0, 3) is None)
  }
}

///|
test "an unreadable page, new decision or later section ends evidence" {
  let b = @chapters.chapters([
    ["Author response", "Reviewer #2:", "References", "Entry"],
  ]).unwrap()
  for
    rows in [
      [],
      ["Editorial decision"],
      ["Editors"],
      ["Reviewer #3:"],
      ["Author response:"],
      ["Public Reviews:"],
      ["References"],
    ] {
    let a = @chapters.chapters([
      ["Reviewer #2", "References", "Entry"],
      FixedArray::makei(rows.length(), i => rows[i]),
      ["Text"],
    ]).unwrap()
    assert_true(a.compare_lists(2, 0, b, 0, 3) is None)
  }
}

///|
test "Chinese numbered headings, fullwidth punctuation and reverse direction" {
  let a = @chapters.chapters([
    ["审稿人＃2（公开评审）：", "参考文献：", "《旧港》"],
  ]).unwrap()
  let b = @chapters.chapters([
    [
      "作者回复：", "审稿人＃2（公开评审）：", "参考文献", "《旧港》",
    ],
  ]).unwrap()
  let check = b.compare_lists(0, 3, a, 0, 2).unwrap()
  assert_false(check.entering_reply)
  assert_eq(check.before[0].literal, "作者回复：")
  assert_eq(check.after[1].literal, "参考文献：")
}
