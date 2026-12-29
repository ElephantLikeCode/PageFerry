///|
test "changed value between two unique labels never inherits an exact subquote" {
  let text = fn(value : String) {
    [
      "阅览室规则西湖分馆",
      "本阅览室每日下午两点开放晚七点关闭",
      "预约须知",
      "临时离开时读者本人" + value + "。离开时请归还坐垫。",
      "学期末的特别安排请提前阅览通知",
      "周末闭馆",
      "阅览座位到期请自觉整理书桌并带走物品",
    ]
  }
  let old = text("可以留座")
  let new_page = text("不可以留座")
  let pair : FieldPair = { before: old, after: new_page, witnesses: [1, 6], }
  let start = "临时离开时读者本人".length()
  let lookup = fn(sample) { edited_box(sample, 3, start, start + 4) }
  assert_eq(lookup(pair), [start, start + 5])
  assert_eq(lookup({ ..pair, witnesses: [1, 1], }), [])
  assert_eq(lookup({ ..pair, witnesses: [1, 3], }), [])
  assert_eq(lookup({ ..pair, after: text(""), }), [])
  assert_eq(lookup({ ..pair, after: old, }), [])
  assert_eq(edited_box(pair, -1, start, start + 4), [])
  assert_eq(edited_box(pair, 3, 1, start + 4), [])
  assert_eq(edited_box(pair, 3, start, 999), [])
  let other = text("不得留座")
  other[0] = "阅览室规则东湖分馆"
  assert_eq(lookup({ ..pair, after: other, }), [])
  let copy = new_page.copy()
  copy.push(new_page[3])
  assert_eq(lookup({ ..pair, after: copy, }), [])
  let reordered = new_page.copy()
  reordered[2] = "临时公告"
  assert_eq(lookup({ ..pair, after: reordered, }), [])
  let swapped = new_page.copy()
  swapped[1] = "本阅览室每日上午八点开放晚八点关闭"
  assert_eq(lookup({ ..pair, after: swapped, }), [])
}
