///|
fn contract_card(id : String, phrase : String) -> Page {
  book([
    "agreementforthe" + id + "office",
    "reference" + id + "beforetheannualreview",
    "paymentterms",
    phrase,
    "policysummaryforthesame" + id + "office",
    "alwaysretainacopyofthepolicy.",
  ]).pages[0]
}

///|
test "moving a tied cutout to its own record never approves a changed deadline" {
  let old = "storethereceiptfor17days."
  let fresh = "storethereceiptfor54days."
  let p = contract_card("northern", old)
  let others = contract_card("eastern", old)
  let decoy = contract_card("western", old)
  let a : Book = { pages: [p, others, decoy], }
  let b : Book = { pages: [decoy, others, contract_card("northern", fresh)], }
  let start = p.lines[3] + 8
  let x : Span = { page: 0, start, end: start + 7, }
  assert_eq(a.quote(x), "receipt")
  let result = locate(a, b, x)
  assert_eq(result.status, "review")
  assert_eq(result.reason, "surrounding")
  assert_eq(result.choices[0].evidence, "field")
  assert_eq(result.choices[0].to.page, 2)
  assert_eq(b.quote(result.choices[0].to), "receipt")
  assert_true(result.choices.any(c => c.to.page != 2))
}

///|
test "a repeated heading, repeated phrase or missing independent boundary cannot resolve a tie" {
  let p = contract_card("northern", "storethereceiptfor17days.")
  let changed = contract_card("northern", "storethereceiptfor54days.")
  let double = contract_card(
    "northern", "storethereceiptwiththereceiptfor54days.",
  )
  let a : Book = { pages: [p], }
  let start = p.lines[3] + 8
  let x : Span = { page: 0, start, end: start + 7, }
  let conflict : Verdict = {
    status: "review",
    reason: "tie",
    choices: [],
    risks: ["tie"],
  }
  let incomplete = book([
      "agreementforthenorthernoffice", "paymentterms", "storethereceiptfor54days.",
      "policysummaryforthesamenorthernoffice",
    ]).pages[0]
  for
    pages in [
      [changed, changed],
      [double],
      [incomplete],
      [p],
      [contract_card("western", "storethereceiptfor54days.")],
    ] {
    assert_true(revised_field(a, x, { pages, }, conflict).choices.is_empty())
  }
  let guarded = { ..conflict, risks: ["tie", "removed"], }
  assert_true(
    revised_field(a, x, { pages: [changed], }, guarded).choices.is_empty(),
  )
}
