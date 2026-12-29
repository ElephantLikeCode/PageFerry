///|
test "duplicate sheets require an explicit order and a unique embedding" {
  let a = ["start", "pad", "pad", "end"]
  assert_eq(ordered_surfaces(a, ["cover", "start", "pad", "pad", "end"]), [
    1, 2, 3, 4,
  ])
  assert_eq(ordered_surfaces(a, ["start", "pad", "new", "pad", "end"]), [
    0, 1, 3, 4,
  ])
  assert_eq(ordered_surfaces(a, ["start", "pad", "pad", "pad", "end"]), [])
  assert_eq(ordered_surfaces(a, ["start", "pad", "end"]), [])
  assert_eq(ordered_surfaces(a, ["pad", "start", "pad", "end"]), [])
  assert_eq(ordered_surfaces(["", "b"], ["a", "", "b"]), [])
  assert_eq(pair_surfaces(a, a), [0, -2, -2, 3])
}

///|
fn sheet_strings(n : Int32) -> Array[Array[String]] {
  if n == 0 {
    return [[]]
  }
  let words : Array[Array[String]] = []
  for x in sheet_strings(n - 1) {
    for k in ["a", "b"] {
      let v = x.copy()
      v.push(k)
      words.push(v)
    }
  }
  words
}

///|
/// Independent oracle that enumerates all ways of assigning appearances.
/// Stop at two embeddings. This code is never shipped in the app.
fn order_oracle(
  a : Array[String],
  b : Array[String],
  start : Int32,
  pending : Array[Int32],
  answers : Array[Array[Int32]],
) -> Unit {
  if pending.length() == a.length() {
    answers.push(pending)
    return
  }
  for j in start..<b.length() {
    if answers.length() >= 2 {
      return
    }
    if b[j] == a[pending.length()] {
      let x = pending.copy()
      x.push(j)
      order_oracle(a, b, j + 1, x, answers)
    }
  }
}

///|
test "compare against an exhaustive independent matcher, including ambiguous cases" {
  for i in 1..<5 {
    for a in sheet_strings(i) {
      for j in 0..<7 {
        for b in sheet_strings(j) {
          let answers = []
          order_oracle(a, b, 0, [], answers)
          let expected = if answers.length() == 1 { answers[0] } else { [] }
          assert_eq(ordered_surfaces(a, b), expected)
        }
      }
    }
  }
}
