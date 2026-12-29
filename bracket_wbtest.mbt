///|
test "the same gap is unique even when a numeral occurs hundreds of times" {
  let left = "abriefintroductiontothenorthernrouteanditsrequirements."
  let right = "metresaftertheturningcirclethereisametalbarrier."
  let p = book([left + "4" + right]).pages[0]
  let distractor = book(["4".repeat(170)]).pages[0]
  let a : Book = { pages: [p], }
  let b : Book = { pages: [distractor, p], }
  let x : Span = { page: 0, start: left.length(), end: left.length() + 1, }
  let y = { ..x, page: 1, }
  assert_true(bracketed(a, x, b, y, ["short", "many"]))
  assert_eq(locate(a, b, x).reason, "bracket")
  assert_eq(locate(a, b, x).status, "same")
  assert_true(locate(a, b, x).choices[0].to == y)
  assert_false(bracketed(a, x, b, y, ["tie", "short"]))
  assert_false(bracketed(a, x, b, y, ["claimed", "short"]))
  assert_false(bracketed(a, x, b, y, ["scope", "short"]))
  let twin : Book = { pages: [p, p], }
  assert_false(bracketed(a, x, twin, x, ["short"]))
  assert_false(bracketed(twin, x, b, y, ["short"]))
  assert_true(locate(a, twin, x).status != "same")
  let other = book([left + "7" + right])
  assert_false(bracketed(a, x, other, x, ["short"]))
  assert_true(locate(a, other, x).status != "same")
  let repeated_left : Book = {
    pages: [p, book([left + "7" + "other"]).pages[0]],
  }
  let repeated_right : Book = {
    pages: [p, book(["prefix8" + right]).pages[0]],
  }
  assert_false(bracketed(repeated_left, x, b, y, ["short"]))
  assert_false(bracketed(a, x, repeated_right, x, ["short"]))
}

///|
test "a small change in the units or the label defeats short evidence" {
  let start = "条件相同并且本段办理进度保持不变的情况下，工作人员会在收到通知后尽快安排专人处理并反馈答复。"
  let end = "日内请携带原件和盖章文件到办事处提交申请，如不能到场则必须提前通知工作人员并书面申请延期。"
  let p = book([start + "七" + end])
  let x : Span = { page: 0, start: start.length(), end: start.length() + 1, }
  assert_true(bracketed(p, x, p, x, ["short"]))
  let q = book([start + "七个月" + end])
  assert_false(bracketed(p, x, q, x, ["short"]))
  let l = book(["hold", "七", end])
  assert_false(bracketed(l, { page: 0, start: 4, end: 5, }, p, x, ["short"]))
}
