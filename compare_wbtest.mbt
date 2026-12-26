///|
test "edits preserve both source strings including emoji and literal markup" {
  let samples = [
    "", "小岛", "<b>🚢</b>", "a😀b", "x y\tz", "More than 12%", "no<5",
  ]
  for a in samples {
    for b in samples {
      let delta = compare_text(a, b)
      let mut left = ""
      let mut right = ""
      for d in delta.parts {
        if d.same {
          assert_eq(d.before, d.after)
        }
        left += d.before
        right += d.after
      }
      assert_eq(left, a)
      assert_eq(right, b)
    }
  }
}

///|
test "a changed amount or permission is visible" {
  let c = compare_text("提前两天", "提前五天")
  assert_eq(c.parts[1].before, "两")
  assert_true(c.cues.contains("time"))
  assert_true(
    compare_text("有票即可入内", "有票也不得入内").cues.contains(
      "condition",
    ),
  )
  assert_true(
    compare_text("Apply today", "Do not apply today").cues.contains("condition"),
  )
}

///|
test "do not cut a surrogate pair inside a diff" {
  let c = compare_text("abc🚢d", "abc🚀d")
  assert_eq(c.parts[1].before, "🚢")
  assert_eq(c.parts[1].after, "🚀")
}
