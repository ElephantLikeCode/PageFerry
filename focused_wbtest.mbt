///|
test "a common word can be located after more than a hundred copies" {
  let l = "uniquewritteninstruction"
  let r = "thecorrectworkshoponwednesday."
  let a = book([l + "to" + r])
  let front = book(["to".repeat(166)]).pages[0]
  let b : Book = { pages: [front, a.pages[0]], }
  let span : Span = { page: 0, start: l.length(), end: l.length() + 2, }
  let v = locate(a, b, span)
  assert_eq(v.status, "review")
  assert_true(v.risks.contains("many"))
  assert_eq(v.choices[0].to.page, 1)
  assert_eq(v.choices[0].to.start, span.start)
  assert_eq(b.quote(v.choices[0].to), "to")
}

///|
test "two copied neighborhoods stay ambiguous after retrieving past the cap" {
  let l = "请携带有效证件到登记处办理"
  let r = "示例，完整操作请到窗口办理。"
  let doc = book([l + "登记" + r])
  let front = book(["登记".repeat(140)]).pages[0]
  let after : Book = { pages: [front, doc.pages[0], doc.pages[0]], }
  let v = locate(doc, after, {
    page: 0,
    start: l.length(),
    end: l.length() + 2,
  })
  assert_eq(v.status, "review")
  assert_true(v.risks.contains("many"))
  assert_true(v.risks.contains("tie"))
  assert_eq(v.choices.length(), 2)
  assert_eq(v.choices[0].to.page, 1)
  assert_eq(v.choices[1].to.page, 2)
}

///|
test "a surviving flank can rescue a phrase in an edited section" {
  let l = "theministerialdepartment"
  let r = "postedregistrationdetails."
  let a = book([l + "or" + r])
  let front = book(["or".repeat(181)]).pages[0]
  let b : Book = { pages: [front, book(["openmembersor" + r]).pages[0]], }
  let span : Span = { page: 0, start: l.length(), end: l.length() + 2, }
  let expanded = focused_hits(a, span, b, b.occurrences("or", 120), None)
  assert_eq(expanded[0].page, 1)
  assert_eq(b.quote(expanded[0]), "or")
}
