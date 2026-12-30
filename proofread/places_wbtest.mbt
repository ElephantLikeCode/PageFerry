///|
test "a word in common does not decide between repeated quotations" {
  let r = compare_places([
    "the sampling site ", "label", " contained sand.", "the sampling site ", "label",
    " was wet.", "the sampling site ", "label", " contained sand.",
  ])
  assert_eq(r[0], -1)
  assert_eq(r[1], 0)
  assert_eq(r[2], 2)
  assert_eq(r[3], 16)
  assert_eq(r[r.length() - 1], 1)
  assert_eq(r[4], 1)
  assert_eq(r[7], 1)
}

///|
test "left and right context can support different choices" {
  let r = compare_places([
    "长江流域的旧测站", "数值", "用于校验原表", "长江流域的旧测站",
    "数值", "待重新录入", "临时抽查", "数值", "用于校验原表",
  ])
  assert_eq(r[0], 1)
  assert_eq(r[2], 2)
  assert_eq(r[1], 8)
  assert_eq(r[3], 6)
}

///|
test "numbers, tiny differences and repeated fragments are not unique clues" {
  let r = compare_places([
    "000123456789", "run", " something clear", "000123456789", "run", " something clear",
    "", "run", " something clean",
  ])
  assert_eq(r[0], -1)
  assert_eq(r[2], -1)
  assert_eq(compare_places(["a", "b", "c"]).length(), 0)
  assert_eq(compare_places(["", "x", "", "", "", "", "", "x", ""]).length(), 0)
}

///|
test "bounded differences include insertion, deletion and surrogate pairs" {
  let r = compare_places([
    "", "a😀b", "", "", "a😃b", "", "", "ab", "", "", "a😀b!", "",
  ])
  assert_eq(r[4], 0)
  assert_eq(r[5], 1)
  assert_eq(r[6], 1)
  assert_eq(r[8], 1)
  assert_eq(r[9], 1)
  assert_eq(r[11], 4)
  assert_eq(r[12], 0)
}
