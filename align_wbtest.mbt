///|
fn book(rows : Array[String]) -> Book {
  let starts = []
  let mut text = ""
  for r in rows {
    starts.push(text.length())
    text += r
  }
  { pages: [{ text, lines: starts, }], }
}

///|
test "a newly inserted title page cannot override a quote" {
  let a = book([
    "早班车次", "开车前三十分钟停止售票。", "售票大厅提供自助服务。",
  ])
  let b : Book = { pages: [{ text: "出行指南", lines: [0], }, a.pages[0]], }
  let v = locate(a, b, { page: 0, start: 4, end: 16, })
  assert_eq(v.status, "same")
  assert_eq(v.choices[0].to.page, 1)
}

///|
test "changed policy survives in another department" {
  let a = book([
    "北门借阅区", "每人每天可借阅六册。", "申请人在前台登记。",
    "南门借阅区", "周五开放。",
  ])
  let b = book([
    "南门借阅区", "每人每天可借阅六册。", "申请人在前台登记。",
    "新北馆规定", "每人每天可借阅三册。", "登记将改为线上进行。",
  ])
  let v = locate(a, b, { page: 0, start: 5, end: 15, })
  assert_eq(v.status, "changed")
  assert_eq(b.quote(v.choices[0].to), "每人每天可借阅三册。")
  assert_true(v.choices[1].exact)
  assert_true(v.risks.contains("scope"))
}

///|
test "repeated indistinguishable text remains unresolved" {
  let a = book(["longcontext", "reused", "severalwordsafter"])
  let b : Book = { pages: [a.pages[0], a.pages[0]], }
  let v = locate(a, b, { page: 0, start: 11, end: 17, })
  assert_eq(v.status, "review")
  assert_eq(v.choices.length(), 2)
}

///|
test "retain a one-character replacement between two anchors" {
  let a = book([
    "请将新订单的材料寄到第", "六", "服务窗口领取凭证和卡片。",
  ])
  let b = book([
    "请将新订单的材料寄到第", "九", "服务窗口领取凭证和卡片。",
  ])
  let v = locate(a, b, a.occurrences("六", 1)[0])
  assert_eq(v.status, "changed")
  assert_eq(b.quote(v.choices[0].to), "九")
}

///|
test "invalid ranges and empty books are refused" {
  let a : Book = { pages: [], }
  assert_eq(locate(a, a, { page: -1, start: 0, end: 2, }).status, "missing")
  assert_true(!Book::check({ pages: [{ text: "a", lines: [0, 2], }], }))
}

///|
test "near-perfect impostor with a different item identifier remains at its own source" {
  let a = book([
    "localrentals", "ab9/60days", "contactthedesk.", "outsiderentals", "pleaseask.",
    "localrentals", "ab8/60days", "contactthedesk.",
  ])
  let b = book([
    "outsiderentals", "ab9/60days", "contactthedesk.", "homedelivery", "ab9/30days",
    "checkonline.", "localrentals", "ab8/60days", "contactthedesk.",
  ])
  let v = locate(a, b, a.occurrences("ab9/60days", 1)[0])
  assert_eq(v.status, "changed")
  assert_eq(b.quote(v.choices[0].to), "ab9/30days")
}

///|
test "two flanks directly joined provide deletion evidence" {
  let a = book([
    "auniqueblockbefore.", "thispartdisappears", "therestisidentical.",
  ])
  let b = book(["auniqueblockbefore.", "therestisidentical."])
  let v = locate(a, b, a.occurrences("thispartdisappears", 1)[0])
  assert_eq(v.reason, "removed")
  assert_eq(v.choices.length(), 0)
}

///|
test "a frequently occurring right flank must not suppress a distinctive left anchor" {
  let a = book([
    "whentheapplicationruns", "no).", "addedinversion3.4.", "newchapter.",
  ])
  let lead = book([
    "whentheapplicationruns", "yes).", "addedinversion3.4.", "changedinthenextedition.",
  ])
  let repeated = book([
    "optionsandsettings", "no).", "addedinversion3.4.", "referencetable.",
  ])
  let b : Book = { pages: Array::make(71, repeated.pages[0]), }
  b.pages[37] = lead.pages[0]
  let v = locate(a, b, a.occurrences("no).", 1)[0])
  assert_eq(v.status, "changed")
  assert_eq(v.choices[0].to.page, 37)
  assert_eq(b.quote(v.choices[0].to), "yes).")
}
