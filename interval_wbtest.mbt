///|
test "two stable boundaries beat a copied heading on another page" {
  let l = "本班车从市中心广场西面上客。"
  let r = "中途如需下车请提前与领队沟通。"
  let q = "请提前三十分钟到站。"
  let a = book([l, "早晨车次", q, "请依次排队。", r])
  let b : Book = {
    pages: [
      book([
        "当天加班车请直接联系司机。", "早晨车次", q, "请依次排队。",
        "本班不接受电话预订。",
      ]).pages[0],
      book([
        l, "首班车辆", "请提前二十", "分钟到站。", "请带好行李。",
        r,
      ]).pages[0],
    ],
  }
  let start = a.pages[0].lines[2]
  let v = locate(a, b, { page: 0, start, end: start + q.length(), })
  assert_eq(v.status, "changed")
  assert_eq(v.reason, "interval")
  assert_eq(v.choices[0].to.page, 1)
  assert_eq(b.quote(v.choices[0].to), "请提前二十分钟到站。")
  assert_true(v.choices.any(c => c.exact))
  let bounds = boundary_evidence(
    a,
    { page: 0, start, end: start + q.length(), },
    b,
  )
  assert_eq(bounds.length(), 2)
  assert_eq(b.quote(bounds[0]), l)
  assert_eq(b.quote(bounds[1]), r)
}

///|
test "empty interval plus a surviving quote elsewhere cannot be batched" {
  let l = "订阅后每个月收到两次更新。"
  let r = "可在通知中心随时取消订阅。"
  let q = "每盒附一本手册。"
  let a = book([l, "家庭订阅", q, "快递按时送达。", r])
  let b : Book = {
    pages: [
      book([l, r]).pages[0],
      book([
        "下列优惠仅适用于机构。", "家庭订阅", q, "快递按时送达。",
        "取件前请核对电话。",
      ]).pages[0],
    ],
  }
  let start = a.pages[0].lines[2]
  let s : Span = { page: 0, start, end: start + q.length(), }
  let v = locate(a, b, s)
  assert_eq(v.status, "review")
  assert_eq(v.reason, "outside")
  assert_true(v.choices[0].exact)
}

///|
test "reversed or repeated boundary lines are not witnesses" {
  let l = "thisisthefirstanchor."
  let r = "thesecondanchorisalsoquiteunique."
  let q = "afourteenletterword."
  let a = book([l, q, r])
  let s : Span = { page: 0, start: l.length(), end: l.length() + q.length(), }
  assert_true(outer_interval(a, s, book([r, q, l])) is None)
  assert_true(outer_interval(a, s, book([l, l, q, r])) is None)
  assert_true(outer_interval(a, s, book([l, q, r, r])) is None)
  assert_true(
    outer_interval(a, { page: 0, start: l.length() + 1, end: s.end, }, a)
    is None,
  )
}
