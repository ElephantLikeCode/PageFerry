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

///|
test "keep moved parts of a short Chinese replacement readable" {
  let x = compare_text(
    "取件时需要提供纸质凭证。", "取件时无需提供纸质凭证。",
  )
  assert_eq(x.parts.length(), 3)
  assert_eq(x.parts[1].before, "需要")
  assert_eq(x.parts[1].after, "无需")
  assert_true(x.cues.contains("condition"))
  let y = compare_text("A需B", "C需D")
  assert_eq(y.parts.length(), 3)
}

///|
test "whole Latin words, contractions and values are indivisible and balanced" {
  for
    pair in [
      ("includes", "excludes"),
      ("six", "nine"),
      ("left", "rear"),
      ("1,250.50", "1,250.95"),
      ("10", "100"),
      ("don't", "doesn't"),
      ("café", "cafés"),
      ("ﬁle", "ﬁles"),
    ] {
    let (x, y) = pair
    let c = compare_text("Use " + x + " here", "Use " + y + " here")
    assert_eq(c.parts.length(), 3)
    assert_eq(c.parts[1].before, x)
    assert_eq(c.parts[1].after, y)
  }
  let inserted = compare_text("may act", "may not act")
  assert_eq(inserted.parts[1].before, "")
  assert_eq(inserted.parts[1].after, "not ")
  assert_true(inserted.cues.contains("condition"))
  let m = compare_text("气温10.5°C", "气温12.5°C")
  assert_eq(m.parts[1].before, "10.5")
  assert_eq(m.parts[1].after, "12.5")
}
