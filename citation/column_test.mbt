///|
test "compare short captions on both sides and refuse a tie" {
  let left = "The morning crew marked the original location of every buoy on the chart. The relief crew checked the reading before recording the "
  let part = "gauge data"
  let right = " from the same station. The next trip was postponed until conditions in the channel improved. Only the first survey was used."
  let before = left + part + right
  let caption = "The appendix quotes the " +
    part +
    " from the same station. Another team supplied the figures."
  let k = left.length()
  let j = "The appendix quotes the ".length()
  assert_true(
    @citation.stronger_run(
      before,
      k,
      k + 10,
      caption,
      j,
      "New front matter. " + before,
      k + 18,
    ),
  )
  assert_false(@citation.stronger_run(before, k, k + 10, before, k, before, k))
  assert_false(
    @citation.stronger_run(before, k, k + 10, caption, j, before + before, k),
  )
  assert_false(
    @citation.stronger_run(
      before,
      k,
      k + 10,
      caption,
      j,
      "XXX" + part + right,
      3,
    ),
  )
  assert_false(
    @citation.stronger_run(
      before,
      k,
      k + 10,
      caption,
      j,
      left + part + " differences",
      k,
    ),
  )
  assert_false(
    @citation.stronger_run(before, k, k + 10, caption, j, before, -1),
  )
}

///|
test "constant baseline shift retains every horizontal glyph origin" {
  let a : FixedArray[Double] = [
    1.0, 5.0, 6.0, 5.0, 0.0, 9.0, 0.8, -0.2, 7.0, 5.0, 9.0, 5.0, 0.0, 9.0, 0.8, -0.2,
  ]
  let b : FixedArray[Double] = [
    1.0, 10.0, 6.0, 10.0, 0.0, 9.0, 0.8, -0.2, 7.0, 10.0, 9.0, 10.0, 0.0, 9.0, 0.8,
    -0.2,
  ]
  assert_true(@citation.constant_set(a, b, 0, 0, 2, 1.0, false))
  assert_false(@citation.constant_set(a, b, 0, 0, 2, 1.0, true))
  b[8] = 7.06
  assert_false(@citation.constant_set(a, b, 0, 0, 2, 1.0, false))
  assert_false(@citation.constant_set(a, b, 0, 0, 3, 1.0, false))
}

///|
test "a painted symbol outside the text layer must be visible and isolated" {
  let sample = fn(sign : Bool) {
    FixedArray::makei(80 * 40, fn(i) {
      let x = i % 80
      let y = i / 80
      let dx = x - 16
      let dy = y - 20
      let r = dx * dx + dy * dy
      if (sign && r >= 64 && r <= 100) || (x > 44 && x < 66 && y > 6 && y < 34) {
        1
      } else {
        0
      }
    })
  }
  let a = sample(true)
  let none = sample(false)
  assert_true(@citation.unlisted_sign(a, a, 80, 40, 35))
  assert_false(@citation.unlisted_sign(a, none, 80, 40, 35))
  assert_false(@citation.unlisted_sign(none, none, 80, 40, 35))
  assert_false(@citation.unlisted_sign(a, a, 80, 40, 26))
  a[0] = 1
  assert_false(@citation.unlisted_sign(a, a, 80, 40, 35))
  assert_false(@citation.unlisted_sign(a, a, 80, 39, 35))
}
