///|
test "the same reviewer label cannot erase the parent on an earlier page" {
  let a = review_outline([
    ["Reviewer #3 (Public review):", "Summary:"],
    ["The archive opens on Sunday."],
  ]).unwrap()
  let b = review_outline([
    ["Author response:", "Public Reviews:"],
    ["Reviewer #1 (Public review):", "Summary:"],
    ["Reviewer #3 (Public review):", "Summary:"],
    ["The archive opens on Sunday."],
  ]).unwrap()
  assert_eq(a.change(1, 0, b, 3, 0), Some(EnteredResponse))
  assert_eq(b.change(3, 0, a, 1, 0), Some(LeftResponse))
  let trail = b.headings(3, 0)
  assert_eq(trail.length(), 2)
  assert_eq(trail[0], { page: 0, line: 0, literal: "Author response:", })
  assert_eq(trail[1], {
    page: 2,
    line: 0,
    literal: "Reviewer #3 (Public review):",
  })
  assert_eq(b.change(3, 0, b, 1, 0), Some(ChangedReviewer))
  assert_eq(b.change(3, 0, b, 2, 1), Some(NoChange))
}

///|
test "changes within a page use the start of the marked line" {
  let book = review_outline([
    [
      "Reviewer #1 (Public Review):", "Summary:", "Part of the review.", "Authors’ response:",
      "Public reviews:", "Reviewer #1 ( Public review):", "Part of the review.",
      "Recommendations for the authors:", "Reviewer #1 (Recommendations for the authors):",
      "Our decision.", "References", "A new paper.",
    ],
  ]).unwrap()
  assert_eq(book.headings(0, 2).length(), 1)
  assert_eq(book.change(0, 2, book, 3, 0), None)
  assert_eq(book.change(0, 2, book, 0, 3), Some(EnteredResponse))
  assert_eq(book.change(0, 0, book, 0, 6), Some(EnteredResponse))
  assert_eq(book.change(0, 6, book, 0, 9), Some(ChangedAdvice))
  assert_eq(book.headings(0, 9).length(), 3)
  assert_true(book.headings(0, 11).is_empty())
  assert_eq(book.change(0, 9, book, 0, 11), Some(LeftResponse))
  assert_true(book.headings(0, 12).is_empty())
}

///|
test "a quotation inside another reply is not a new public review" {
  let x = review_outline([
    [
      "作者答复：", "评审人 2（公开评审意见）：", "需要补充日期。",
    ],
  ]).unwrap()
  let y = review_outline([
    ["回复审稿人", "审稿人 #2:", "需要补充日期。"],
  ]).unwrap()
  let z = review_outline([["审稿人＃3：", "需要补充日期。"]]).unwrap()
  assert_eq(x.change(0, 2, y, 0, 2), Some(NoChange))
  assert_eq(z.change(0, 1, y, 0, 2), Some(EnteredResponse))
  assert_eq(
    x.headings(0, 2)[1].literal,
    "评审人 2（公开评审意见）：",
  )
  assert_eq(y.headings(0, 2)[1].literal, "审稿人 #2:")
  assert_eq(z.headings(0, 1)[0].literal, "审稿人＃3：")
}

///|
test "whole headings only and no invented text from a missing page" {
  for
    s in [
      "The author response:", "Author response: we agree.", "Reviewer #1 asks", "Reviewer #1 (Public review) says",
      "Referee 001", "Referee 2b", "Referee 9999", "Author response: \u{202e}", "Review\u{200b}er #4",
      "Author response:\nReviewer #2", "Reviewer 1<>", "<a>Author response:</a>",
      "审稿人 1 提到",
    ] {
    let m = review_outline([[s, "Body"]]).unwrap()
    assert_true(m.headings(0, 1).is_empty())
  }
  let book = review_outline([["Author response:"], [], ["A line"]]).unwrap()
  assert_true(book.headings(2, 0).is_empty())
  assert_true(book.headings(-1, 0).is_empty())
  assert_eq(book.change(0, 0, book, 1, 0), None)
  assert_eq(book.change(0, 0, book, 0, -1), None)
  assert_true(review_outline([]) is None)
  assert_true(review_outline(FixedArray::make(4097, [""])) is None)
  assert_true(review_outline([FixedArray::make(4097, "Author reply:")]) is None)
  assert_true(review_outline([FixedArray::make(200001, "")]) is None)
}

///|
test "show the actual report heading and never mislabel a quoted review" {
  let a = review_outline([
    ["Public reviews:"],
    ["Reviewer #2:"],
    ["Field notes."],
  ]).unwrap()
  let b = review_outline([
    ["Author response:"],
    ["Public reviews:"],
    ["Reviewer #2:"],
    ["Field notes."],
  ]).unwrap()
  assert_eq(a.headings(2, 0), [
    { page: 0, line: 0, literal: "Public reviews:", },
    { page: 1, line: 0, literal: "Reviewer #2:", },
  ])
  assert_eq(b.headings(3, 0), [
    { page: 0, line: 0, literal: "Author response:", },
    { page: 2, line: 0, literal: "Reviewer #2:", },
  ])
  assert_eq(a.change(2, 0, b, 3, 0), Some(EnteredResponse))
}

///|
test "complete numbered replies retain their addressee without duplicating labels" {
  for
    heading in [
      "Response to Reviewer #12:", "Reply to the referee 12", "Authors’ response to reviewer 12",
      "对审稿人 12 的答复：", "回复评审人＃12",
    ] {
    let book = review_outline([
      ["Reviewer #12:", "Review text."],
      [heading, "A quotation."],
      ["Reviewer #2:", "More quoted text."],
    ]).unwrap()
    assert_eq(book.section(0, 1), Some(ReportText))
    assert_eq(book.section(1, 1), Some(ReplyText))
    assert_eq(book.section(2, 1), Some(ReplyText))
    assert_eq(book.headings(1, 1).length(), 1)
    assert_eq(book.change(0, 1, book, 1, 1), Some(EnteredResponse))
    assert_eq(book.change(1, 1, book, 2, 1), Some(ChangedReviewer))
    assert_eq(book.section(3, 1), None)
  }
}

///|
test "no heading from a reply mentioned in prose" {
  let index = review_outline([
    [
      "Introduction", "Response to Reviewer #1 was delayed.", "对审稿人三的答复如下",
      "Response to reviewer #1 (draft)", "Reply to 12", "Reviewer #0", "Reviewer #1000",
      "Reply to reviewer #1 yesterday.", "Recommendations for authors:", "A note.",
      "Reply to reviewers:", "Public reviews:",
    ],
  ]).unwrap()
  for i in 0..<8 {
    assert_eq(index.section(0, i), None)
  }
  assert_eq(index.section(0, 9), Some(AdviceText))
  assert_eq(index.section(0, 11), Some(ReplyText))
}
