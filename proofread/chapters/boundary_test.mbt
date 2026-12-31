///|
test "a reference list inside a reply cannot justify a new review" {
  let index = @chapters.chapters([
    ["Reviewer #3 (Public review):", "The earlier comment"],
    ["Author response:", "Reviewer #1:", "Quoted remark"],
    ["References", "A short list", "Another quoted remark"],
    ["Reviewer #3 (Public review):", "The earlier comment"],
  ]).unwrap()
  let review = index.place(0, 1).unwrap()
  let answer = index.place(1, 2).unwrap()
  let anonymous = index.place(2, 2).unwrap()
  let copy = index.place(3, 1).unwrap()
  assert_eq(review.part, @chapters.Report)
  assert_eq(review.reviewer, "3")
  assert_eq(answer.part, @chapters.Reply)
  assert_eq(anonymous.part, @chapters.AfterReply)
  assert_eq(copy.part, @chapters.AfterReply)
  assert_eq(copy.reviewer, "")
  assert_eq(copy.titles.map(t => t.page), [1, 3])
  assert_true(@chapters.needs_check(review, copy))
  assert_true(@chapters.needs_check(anonymous, review))
  assert_false(@chapters.needs_check(answer, copy))
  assert_eq(index.place(2, 3), None)
  assert_eq(index.place(-1, 0), None)
}

///|
test "empty page and new decision end the enclosing heading" {
  let index = @chapters.chapters([
    ["Author response:", "References"],
    [],
    ["Reviewer #2:", "A new item."],
    [
      "作者回复：", "审稿人 ＃3：", "摘录", "参考文献", "文后",
      "编辑决定", "审稿人 3：", "独立意见",
    ],
  ]).unwrap()
  assert_eq(index.place(1, 0), None)
  assert_eq(index.place(2, 1).unwrap().part, @chapters.Report)
  assert_eq(index.place(3, 2).unwrap().part, @chapters.Reply)
  assert_eq(index.place(3, 2).unwrap().reviewer, "3")
  assert_eq(index.place(3, 4).unwrap().part, @chapters.AfterReply)
  assert_eq(index.place(3, 7).unwrap().part, @chapters.Report)
}

///|
test "ordinary prose, figure labels and partial lines are not reply titles" {
  for
    name in [
      "Author response image 1.", "The author response:", "Author response: revised",
      "Author\u{202e} response:", "Author responses are appended.",
    ] {
    let index = @chapters.chapters([
      [name, "References:", "Reviewer #2:", "Text"],
    ]).unwrap()
    assert_eq(index.place(0, 1), None)
    assert_eq(index.place(0, 3).unwrap().part, @chapters.Report)
  }
  assert_eq(@chapters.chapters([]) is None, true)
}
