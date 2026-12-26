///|
test "a page with a stable two-glyph mark must itself be unique" {
  let page = book([
    "operatinginstructions", "switchthepumpontwominutesbeforeusingthecondenser.",
    "attheendofthedayreturnthetoolsandrecordthewaterlevel.", "placethecoverontopofthecontrolswheneveryonehasleft.",
  ])
  let header = book(["shortpreface"]).pages[0]
  let p = page.pages[0]
  let x : Span = { page: 0, start: 41, end: 43, }
  let y : Span = { ..x, page: 1, }
  let next : Book = { pages: [header, p], }
  let repeated : Book = { pages: [p, p], }
  let broken : Book = { pages: [header, { ..p, lines: [0, 25, 58, 102], }], }
  assert_true(same_sheet(page, x, next, y))
  assert_false(same_sheet(page, x, repeated, y))
  assert_false(same_sheet(repeated, x, next, y))
  assert_false(same_sheet(page, x, broken, y))
  assert_false(same_sheet(page, x, next, { ..y, start: 40, }))
  let v = locate(page, next, x)
  assert_eq(v.reason, "sheet")
  assert_true(v.choices[0].to == y)
  assert_eq(v.status, "same")
  assert_eq(locate(page, repeated, x).status, "review")
  assert_eq(locate(page, broken, x).status, "review")
}
