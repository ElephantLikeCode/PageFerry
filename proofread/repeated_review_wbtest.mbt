///|
test "a repeated reviewer after an internal bibliography warrants a check" {
  let pages : FixedArray[FixedArray[String]] = [
    [
      "Reviewer #1 (Public review):", "Reviewer #2 (Public review):", "Old note.",
    ],
    ["Author response:", "Public reviews:", "Reviewer #1 (Public Review)"],
    ["References:", "A source."],
    ["Reviewer #2 (Public Review):", "Second copy."],
    ["More about the figure."],
    ["Decision letter", "Reviewer #2 (Public Review):"],
  ]
  let index = repeated_reviews(pages).unwrap()
  let trail = index.headings(3, 1)
  assert_eq(trail.length(), 5)
  assert_eq(trail[0].page, 0)
  assert_eq(trail[1].literal, "Author response:")
  assert_eq(trail[2].line, 2)
  assert_eq(trail[3].literal, "References:")
  assert_eq(trail[4].page, 3)
  trail.clear()
  assert_eq(index.headings(4, 0).length(), 5)
  for (i, j) in [(-1, 0), (0, 2), (1, 2), (2, 0), (3, 2), (5, 1), (6, 0)] {
    assert_true(index.headings(i, j).is_empty())
  }
  // The ordinary outline itself still ends the reply at References.
  assert_eq(review_outline(pages).unwrap().section(3, 1), Some(ReportText))
}

///|
test "a bibliography or recurring number alone is insufficient" {
  let pages : FixedArray[FixedArray[String]] = [
    ["审稿人 2"],
    ["作者答复", "审稿人 1"],
    ["参考文献"],
    ["审稿人 2"],
  ]
  assert_eq(repeated_reviews(pages).unwrap().headings(3, 0).length(), 5)
  for
    (p, lines) in [
      (0, ["审稿人 3"]),
      (1, ["审稿人 1"]),
      (1, ["作者答复"]),
      (1, ["作者答复", "审稿人 2"]),
      (2, []),
      (2, ["参考文献", "编辑决定"]),
      (2, ["References to the first report"]),
      (2, ["Appendix"]),
      (3, ["审稿人 3"]),
      (3, ["审稿人 2 认为不合理"]),
    ] {
    let changed = pages.copy()
    changed[p] = FixedArray::makei(lines.length(), k => lines[k])
    assert_true(repeated_reviews(changed).unwrap().headings(3, 0).is_empty())
  }
}
