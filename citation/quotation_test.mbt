///|
test "a missing phrase is compared through the same endpoint in all copies" {
  let lead = "This catalogue was first assembled in the autumn of the year before the opening of the exhibition at the library in the town centre. "
  let title = "It contains all four plates."
  let pick = "Itcontainsallfourplates."
  let tail = " The record was prepared last winter and is filed with the original copies which came to the library more than a century ago."
  let changed = " The record was prepared and is filed with the original copies which came to the library more than a century ago."
  let a = printed(lead + title + tail, pick)
  let b = printed(lead + title + changed, pick)
  let c = printed(lead + title + tail, pick)
  let w = a.quotation_windows(b, c)
  assert_eq(w.length(), 6)
  assert_eq(w[1] - w[0], w[5] - w[4])
  assert_eq(w[1] - w[0] - (w[3] - w[2]), 10)
  assert_eq(a.quotation_windows(c, b).length(), 0)
}
