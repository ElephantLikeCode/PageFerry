///|
test "the shared part of a name can precede a pure insertion" {
  let a = ["手册  海棠室", "公共资料", "到海棠室", "海棠分馆"]
  let b = [
    "手册  海棠新馆室", "公共资料", "到海棠新馆室", "海棠新馆分馆",
  ]
  assert_eq(repeated_edit(a, b), [2, 0, 0, 6, 6, 2, 3, 3, 3, 2, 2])
  assert_eq(repeated_edit(b, a), [2, 0, 0, 6, 8, 2, 3, 5, 3, 2, 4])
}

///|
test "one different printed value blocks the entire review group" {
  let a = ["West", "At West", "West desk", "6 days"]
  let b = ["South", "At South", "South desk", "6 days"]
  assert_eq(repeated_edit(a, b).length(), 11)
  assert_eq(repeated_edit(a, a), [])
  assert_eq(repeated_edit(a, ["South", "At South", "South desk", "7 days"]), [])
  assert_eq(repeated_edit(a, ["South", "At West", "South desk", "6 days"]), [])
  assert_eq(repeated_edit(a, ["West", "At South", "South desk", "6 days"]), [])
  assert_eq(repeated_edit(["A", "AA", "A", "A"], ["AB", "AA", "AB", "AB"]), [])
}
