///|
test "an unchanged Chinese noun does not license a negated clause" {
  let a = book([
    "售后须知", "包装损坏的产品支持申请退款，请在原订单发起。",
    "如果需要帮助请联系我们。",
  ])
  let b = book([
    "售后须知", "包装损坏的产品不支持申请退款，请在原订单发起。",
    "如果需要帮助请联系我们。",
  ])
  let start = "售后须知包装损坏的产品支持".length()
  let r = locate(a, b, { page: 0, start, end: start + 4, })
  assert_eq(r.status, "review")
  assert_eq(r.reason, "surrounding")
  assert_eq(b.quote(r.choices[0].to), "申请退款")
}

///|
test "a number outside the highlight or a new unit vetoes the batch" {
  let before = book(["feeis0.35perkgforparcels.", "readtheguide."])
  let after = book(["feeis1.35perkgforparcels.", "readtheguide."])
  let x : Span = { page: 0, start: 17, end: 24, }
  assert_true(frame_changed(before, x, after, x))
  let z = book(["feeis0.35pergforparcels.", "readtheguide."])
  assert_true(frame_changed(before, x, z, { page: 0, start: 16, end: 23, }))
}

///|
test "another sentence or a visual wrap is not a change in the selection" {
  let a = book([
    "前文有两处。", "领取物品需提交身份证明。", "办理窗口为2。",
  ])
  let b = book([
    "前文有三处。", "领取物品需", "提交身份证明。", "办理窗口为3。",
  ])
  let s : Span = { page: 0, start: 13, end: 17, }
  assert_eq(a.quote(s), "身份证明")
  assert_false(frame_changed(a, s, b, s))
  assert_eq(locate(a, b, s).status, "same")
  assert_true(a.frame({ page: 1, start: 0, end: 1, }) is None)
}

///|
test "truncating a long sentence never splits supplementary characters" {
  let s = "𠮷" + "a".repeat(55) + "word" + "b".repeat(55) + "𠮷"
  let a = book([s])
  guard a.frame({ page: 0, start: 57, end: 61, }) is Some(r) else {
    fail("missing range")
  }
  assert_eq(r.start, 2)
  assert_eq(r.end, 116)
}

///|
test "keep exact and expanded span on a new negative qualifier" {
  let a = book([
    "fieldnotes", "thefollowingrulesapplytomembers.", "collectorsmayreturnadefectivedevicewithintheoriginalwarrantyperiod.",
  ])
  let b = book([
    "fieldnotes", "thefollowingrulesapplytomembers.", "collectorsmaynotreturnadefectivedevicewithintheoriginalwarrantyperiod.",
  ])
  let start = "fieldnotesthefollowingrulesapplytomembers.collectorsmay".length()
  let phrase = "returnadefectivedevice"
  let r = locate(a, b, { page: 0, start, end: start + phrase.length(), })
  assert_eq(r.status, "review")
  assert_eq(r.reason, "surrounding")
  assert_eq(b.quote(r.choices[0].to), phrase)
  assert_eq(b.quote(r.choices[1].to), "not" + phrase)
}

///|
test "a line wrap must not conceal a negation" {
  let a = book(["aftersunsetvisitorsmay", "enterhere", "untilclosingtime."])
  let b = book(["aftersunsetvisitorsmaynot", "enterhere", "untilclosingtime."])
  let i = a.pages[0].lines[1]
  let j = b.pages[0].lines[1]
  assert_true(
    frame_changed(a, { page: 0, start: i, end: i + 9, }, b, {
      page: 0,
      start: j,
      end: j + 9,
    }),
  )
}

///|
test "context anchors must not widen a selection to a new dependent clause" {
  let left = "aftertheexperimentweobserved"
  let q = "steadypressure"
  let right = "throughouttheentireobservationperiod."
  let a = book([left + q + right])
  let s : Span = {
    page: 0,
    start: left.length(),
    end: left.length() + q.length(),
  }
  for middle in [q + "atroomtemperature", "asexpectedwith" + q] {
    let b = book([left + middle + right])
    let r = locate(a, b, s)
    assert_eq(r.status, "review")
    assert_eq(r.reason, "addition")
    assert_eq(r.choices.length(), 2)
    assert_true(r.choices[0].exact)
    assert_eq(b.quote(r.choices[0].to), q)
    assert_eq(b.quote(r.choices[1].to), middle)
  }
}

///|
test "narrowing does not silently choose between overlaps or word endings" {
  let p = book(["mainroadmainroad"])
  let x : Span = { page: 0, start: 0, end: 8, }
  let y : Span = { page: 0, start: 0, end: 16, }
  assert_false(retained_edge(p, x, y))
  assert_false(retained_edge(book(["aaaaaaaaaaaaaaaaa"]), x, y))
  assert_false(retained_edge(book(["mainroads"]), x, { ..y, end: 9, }))
  assert_false(retained_edge(p, x, { ..y, page: 1, }))
}

///|
test "a new full line before a marked sentence cannot join the ink" {
  let head = "communityeventsandreservations."
  let h = "downtownentrance"
  let before = "anewsummerterm"
  let after = "beginsonthefirstdayoftheseason."
  let extra = "seasonaldirectionsupdatedinthenewedition"
  let a = book([head, h, before + after])
  let b = book([head, h, extra, before + after])
  let start = head.length() + h.length()
  let x : Span = { page: 0, start, end: start + before.length(), }
  let result = locate(a, b, x)
  assert_eq(result.status, "review")
  assert_eq(result.reason, "addition")
  assert_eq(b.quote(result.choices[0].to), before)
  assert_true(result.choices[0].exact)
  assert_eq(b.quote(result.choices[1].to), extra + before)
}
