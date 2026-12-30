///|
test "retrieve a quoted line after two new word breaks" {
  let r = locate_printed(
    "newnum-bersandcon-sistentend",
    [6, 17],
    "numbersandconsistent",
    "new",
    "end",
  )
  assert_eq(r.length(), 5)
  assert_eq(r[0], 3)
  assert_eq(r[1], 25)
  assert_eq(r[2], 3)
  assert_eq(r[3], 3)
  assert_eq(r[4], 1)
}

///|
test "do not drop fixed dashes, numeric ranges, or mathematical minus" {
  assert_eq(
    locate_printed("milli-second", [], "millisecond", "", "").length(),
    0,
  )
  assert_eq(
    locate_printed("milli-second", [5, 5], "millisecond", "", "").length(),
    0,
  )
  assert_eq(
    locate_printed("before2-2024", [7], "before22024", "", "").length(),
    0,
  )
  assert_eq(
    locate_printed("total−change", [5], "totalchange", "", "").length(),
    0,
  )
  assert_eq(
    locate_printed("milli-second", [6], "millisecond", "", "").length(),
    0,
  )
  assert_eq(
    locate_printed("checkresults", [-1], "checkresults", "", "").length(),
    0,
  )
  assert_eq(
    locate_printed("checkresults", [2147483647], "checkresults", "", "").length(),
    0,
  )
}

///|
test "ambiguous and overlapping locations remain separate" {
  let r = locate_printed("baaaaaaaaac", [], "aaaaaaaa", "b", "c")
  assert_eq(r.length(), 10)
  assert_eq(r[0], 1)
  assert_eq(r[1], 9)
  assert_eq(r[2], 1)
  assert_eq(r[3], 0)
  assert_eq(r[5], 2)
  assert_eq(r[8], 1)
  let z = locate_printed(
    "𐌀读取这一个新版本的段落",
    [],
    "读取这一个新版本的段落",
    "𐌀",
    "",
  )
  assert_eq(z[0], 2)
  assert_eq(z[2], 2)
}

///|
test "damaged text exposes only a single isolated letter" {
  let left = "thelongestunchangedphrase"
  let right = "isneverconfirmedsilently"
  for f in [left, right] {
    let q = f + "\u{fffd}" + left
    let r = locate_printed(f + "ε" + left, [], q, "", "")
    assert_eq(r.length(), 5)
    assert_eq(r[4], 2)
    for ch in ["-", "0", "9", "+", "xx", ""] {
      assert_eq(locate_printed(f + ch + left, [], q, "", "").length(), 0)
    }
  }
  let q = left + "\u{000F}" + right
  let t = left + "ε" + right
  assert_eq(locate_printed(t, [], q, "", "")[4], 2)
  assert_eq(locate_printed(t, [], q + "\u{fffd}", "", "").length(), 0)
  assert_eq(locate_printed(t, [], left + "\u{000F}short", "", "").length(), 0)
  assert_eq(
    locate_printed(t, [], left + "\u{202e}" + right, "", "").length(),
    0,
  )
  assert_eq(locate_printed(t, [], left + "Δ" + right, "", "").length(), 0)
}
