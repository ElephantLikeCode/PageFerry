///|
test "a reflowed paragraph returns two explicit spans on adjacent physical pages" {
  let a = book([
    "标题", "记录员检查了堤岸外面的潮位和船只。", "请签名确认。",
  ])
  let b : Book = {
    pages: [
      book(["标题", "记录员检查了堤岸", "第2页"]).pages[0],
      book(["第3页", "外面的潮位和船只。", "请签名确认。"]).pages[0],
    ],
  }
  let v = locate(a, b, a.occurrences("检查了堤岸外面的潮位", 1)[0])
  assert_eq(v.status, "review")
  assert_eq(v.reason, "split")
  let best = v.choices[0]
  assert_eq(b.quote(best.to), "检查了堤岸")
  let last = best.continuation.unwrap()
  assert_eq(last.page, 1)
  assert_eq(b.quote(last), "外面的潮位")
}

///|
test "a section break cannot erase ordinary words in between" {
  let a = book(["keepthelabel", "remembertobringyourhat", "seetheindex"])
  let b : Book = {
    pages: [
      book(["keepthelabel", "rememberto", "unrelatedwords"]).pages[0],
      book(["bringyourhat", "seetheindex"]).pages[0],
    ],
  }
  let v = locate(a, b, a.occurrences("remembertobringyourhat", 1)[0])
  assert_false(v.risks.contains("split"))
}

///|
test "a split exact hit competes with a second intact instance" {
  let a = book(["prefixtext", "abababacoffee", "trailingtext"])
  let b : Book = {
    pages: [
      book(["prefixtext", "ababa"]).pages[0],
      book(["bacoffee", "trailingtext"]).pages[0],
      a.pages[0],
    ],
  }
  let v = locate(a, b, a.occurrences("abababacoffee", 1)[0])
  assert_eq(v.status, "review")
  assert_eq(v.choices.length(), 2)
}
