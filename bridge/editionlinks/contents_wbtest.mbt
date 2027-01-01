///|
fn title_tape(shift : Int32, common : Bool) -> FixedArray[Int32] {
  let slots = FixedArray::make(160, 0)
  for i in 0..<16 {
    for group in 0..<2 {
      let n = (group * 16 + i) * 5
      slots[n] = i + 1
      slots[n + 1] = 80 + i
      slots[n + 2] = if common { 1 + i / 4 } else { 1 }
      slots[n + 3] = if group == 0 { 1 } else { shift + 2 + i }
      slots[n + 4] = if group == 0 { 2 + i } else { 0 }
    }
  }
  slots
}

///|
fn empty(answer : FixedArray[Int32]) -> Unit raise {
  for n in answer {
    assert_eq(n, 0)
  }
}

///|
test "a shifted preface changes no contents links" {
  let a = title_tape(3, true)
  let b = title_tape(8, true)
  let out = pair_editions(a, b)
  assert_eq(out.length(), 32)
  for i in 0..<16 {
    assert_eq(out[i], 0)
    assert_eq(out[i + 16], i + 17)
  }
}

///|
test "a repeated body number poisons both copies" {
  let a = title_tape(3, true)
  let b = title_tape(3, true)
  b[18 * 5] = b[17 * 5]
  let out = pair_editions(a, b)
  assert_eq(out[17], 0)
  assert_eq(out[18], 0)
  assert_eq(out[21], 22)
}

///|
test "changed wording or wrong page abstains locally" {
  let a = title_tape(3, true)
  let b = title_tape(3, true)
  b[5 * 5 + 1] = 111
  b[21 * 5 + 1] = 111
  b[7 * 5 + 4] += 1
  let out = pair_editions(a, b)
  assert_eq(out[21], 0)
  assert_eq(out[23], 0)
  assert_eq(out[25], 26)
}

///|
test "cannot identify a book from a few titles or a single chapter" {
  let a = title_tape(3, false)
  empty(pair_editions(a, a))
  let b = title_tape(2, true)
  for i in 0..<8 {
    b[i * 5 + 4] += 1
  }
  empty(pair_editions(b, title_tape(3, true)))
}

///|
test "order must agree inside and across books" {
  let a = title_tape(2, true)
  let b = title_tape(2, true)
  for i in 0..<2 {
    b[i] = a[5 + i]
    b[5 + i] = a[i]
  }
  empty(pair_editions(a, b))
  for i in 0..<2 {
    b[80 + i] = a[85 + i]
    b[85 + i] = a[80 + i]
  }
  empty(pair_editions(a, b))
}

///|
test "invalid pages, unknown tokens and malformed arrays" {
  let a = title_tape(0, true)
  empty(pair_editions(a, [1, 2, 3]))
  empty(pair_editions([], []))
  for broken in [0, 1, 2, 3, 4] {
    let b = title_tape(0, true)
    b[broken] = -1
    empty(pair_editions(a, b))
  }
}
