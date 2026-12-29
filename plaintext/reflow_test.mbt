///|
test "a page split preserves both raw spans, excluding the intervening footer" {
  let old = [
    "标题\n记录员检查了堤岸外面的潮位和船只。\n请签名确认。",
  ]
  let pages = [
    "标题\n记录员检查了堤岸\n第2页", "第3页\n外面的潮位和船只。\n请签名确认。",
  ]
  guard @plaintext.compare(old, pages, "检查了堤岸外面的潮位")
    is Ok(r) else {
    fail("no result")
  }
  assert_eq(r.reason, "split")
  let c = r.candidates[0]
  assert_true(c.difference is SplitPage)
  guard c.continuation is Some(tail) else { fail("missing tail") }
  assert_eq(c.target.page, 0)
  assert_eq(tail.page, 1)
  assert_eq(pages[0][c.target.start:c.target.end].to_owned(), "检查了堤岸")
  assert_eq(pages[1][tail.start:tail.end].to_owned(), "外面的潮位")
  assert_eq(c.excerpt, "检查了堤岸 〔换页〕 外面的潮位")
  assert_eq(c.numeric_change, "")
  assert_true(
    r.entry(index=0) is Some({ target: Some({ first: 0, last: 1, .. }), .. }),
  )
}

///|
test "the old sentence can be a decoy in a revised policy" {
  let left = "寄存业务请前往西厅的常设服务窗口。"
  let right = "如有疑问可以将复核表格投入信箱。"
  let old = "取件时需要提供纸质凭证。"
  let next = "取件时无需提供纸质凭证。"
  let previous = [
    left + "\n到店办理\n" + old + "\n请查阅纸质说明。\n" + right,
  ]
  let revised = [
    "临时窗口位于东厅的移动服务站。\n到店办理\n" +
    old +
    "\n请查阅纸质说明。\n此处仅处理临时业务。",
    left +
    "\n人工受理\n" +
    next +
    "\n可到咨询台查看说明。\n" +
    right,
  ]
  guard @plaintext.compare(previous, revised, old) is Ok(r) else {
    fail("no result")
  }
  assert_eq(r.alignment, "changed")
  assert_eq(r.candidates.length(), 2)
  assert_eq(r.candidates[0].target.page, 1)
  assert_true(r.candidates[0].difference is EditedSelection)
  assert_eq(r.candidates[1].target.page, 0)
  assert_true(r.candidates[1].normalized_exact)
  assert_true(r.entry(index=0) is Some({ decision: Pending, .. }))
}

///|
test "a missing target is never converted into a fabricated destination" {
  guard @plaintext.compare(
      ["A named record in the old register."],
      [""],
      "named record",
    )
    is Ok(r) else {
    fail("missing should still yield an inspection")
  }
  assert_true(r.candidates.is_empty())
  assert_true(r.entry(index=0) is None)
  assert_true(r.entry() is Some({ decision: Pending, target: None, .. }))
}
