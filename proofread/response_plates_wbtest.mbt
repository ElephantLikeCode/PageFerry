///|
test "an appendix can interrupt a long quotation in a response letter" {
  let pages : FixedArray[FixedArray[String]] = [
    ["Author Response", "Reviewer #2 (Public Review)"],
    ["Appendix:", "Author response table 1."],
    ["Author response image 2."],
    ["Bridge fees", "Reviewer #3 (Public review):", "Observation."],
    ["Continued"],
    ["References", "Reviewer #3 (Public review):"],
  ]
  let main = review_outline(pages).unwrap()
  assert_eq(main.section(3, 2), Some(ReportText))
  let extra = response_plates(pages).unwrap()
  let trail = extra.headings(3, 2)
  assert_eq(trail.length(), 5)
  assert_eq(trail[0].literal, "Author Response")
  assert_eq(trail[3].page, 2)
  assert_eq(trail[4].line, 1)
  assert_eq(extra.headings(4, 0).length(), 5)
  trail.clear()
  assert_eq(extra.headings(3, 1).length(), 5)
  for
    (p, i) in [
      (-1, 1),
      (3, -1),
      (3, 0),
      (3, 3),
      (1, 0),
      (0, 1),
      (2, 0),
      (5, 0),
      (5, 1),
      (6, 0),
    ] {
    assert_true(extra.headings(p, i).is_empty())
  }
}

///|
test "two distinct printed captions and an uninterrupted sequence are necessary" {
  for
    pages in [
      [
        ["Appendix", "Author response image 1."],
        ["Author response table 1."],
        ["Reviewer 1"],
      ],
      [
        ["Author response", "Author response table 1."],
        ["Appendix", "Author response image 2."],
        ["Reviewer 2"],
      ],
      [
        ["Author response", "Appendix", "Author response image 1."],
        ["Author response image 1."],
        ["Reviewer 2"],
      ],
      [
        ["Author response", "Appendix", "Author response table 1."],
        [],
        ["Author response image 2."],
        ["Reviewer 2"],
      ],
      [
        ["Author response", "Appendix"],
        ["Author response image 1.", "Author response table 1."],
        ["Reviewer 2"],
      ],
      [
        ["Author response", "Appendix", "Author response table 1."],
        ["Chapter 3", "Author response image 2."],
        ["Reviewer 2"],
      ],
      [
        ["Author response", "Appendix", "Author response table 1."],
        ["Author response image 2."],
        ["References", "Reviewer 2"],
      ],
      [
        ["Author response", "Appendix", "Author response table 1."],
        ["Author response image 2."],
        ["The reviewer is right."],
      ],
    ] {
    let book = FixedArray::makei(pages.length(), i => {
      FixedArray::makei(pages[i].length(), j => pages[i][j])
    })
    let d = response_plates(book).unwrap()
    let p = pages.length() - 1
    assert_true(d.headings(p, pages[p].length() - 1).is_empty())
  }
  for
    label in [
      "Author response image 1 identifies the station.", "Fig. 1.", "Figure 2", "Author response image 0.",
      "Author response image 4b", "Author response image 002.", "Author response table 1000.",
      "Author response figure ", "Our author response table 3.",
    ] {
    assert_false(response_caption(heading_key(label)))
  }
}

///|
test "a response caption is a local warning, not a document wide title" {
  let lines : FixedArray[FixedArray[String]] = FixedArray::make(42, ["Text"])
  lines[0] = ["AUTHOR RESPONSE"]
  lines[1] = ["Appendix:", "Author response figure 3."]
  lines[3] = ["Author response table 3:"]
  lines[4] = ["Reviewer #5"]
  lines[14] = ["Reviewer #6"]
  let d = response_plates(lines).unwrap()
  assert_eq(d.headings(5, 0).length(), 5)
  assert_true(d.headings(10, 0).is_empty())
  assert_true(d.headings(14, 0).is_empty())
  assert_true(response_plates([]) is None)
  assert_true(response_plates(FixedArray::make(4097, ["Text"])) is None)
  assert_true(response_plates([FixedArray::make(200001, "Text")]) is None)
}
