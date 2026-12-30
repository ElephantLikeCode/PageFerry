///|
fn frame_grid() -> FixedArray[Double] {
  let data = FixedArray::make(32, 0.0)
  for i in 0..<4 {
    let k = i * 8
    data[k] = 10.0 + 6.0 * i.to_double()
    data[k + 1] = if i == 0 { 22.0 } else { 15.0 }
    data[k + 2] = data[k] + 5.0
    data[k + 3] = data[k + 1]
    data[k + 5] = 10.0
    data[k + 6] = 0.75
    data[k + 7] = -0.25
  }
  data
}

///|
fn example_box() -> FixedArray[Double] {
  [10.0, 30.0, 33.0, 30.0, 10.0, 10.0, 33.0, 10.0]
}

///|
fn example_patch(delta : Int32) -> FixedArray[Int32] {
  let out = FixedArray::make(256, 255)
  for i in 2..<14 {
    out[i * 16 + 3 + delta] = 20
    out[i * 16 + 9 + delta] = 20
  }
  out
}

///|
test "a damaged delimiter still needs a matching grid and visible ink" {
  let one = frame_grid()
  let two = frame_grid()
  let a = example_patch(0)
  let b = example_patch(1)
  let box = example_box()
  two[6] = 0.67
  two[7] = -0.18
  two[1] = two[1] - 0.01
  two[3] = two[1]
  assert_true(preview_frame("⌊N+x", "�N+x", one, two, box, 16, 16, a, b))
  assert_true(preview_frame("�N+x", "⌊N+x", two, one, box, 16, 16, b, a))
  assert_true(preview_frame("⌊N+x", "⌊N+x", one, two, box, 16, 16, a, b))
  for
    s in [
      "⌊N−x", "⌈N+x", "⌊n+x", "⌊N+�", "⌊�+x", "�N+�", "⌊N+x!",
      "⌊N\u{202e}x",
    ] {
    assert_false(preview_frame("⌊N+x", s, one, two, box, 16, 16, a, b))
  }
  assert_false(preview_frame("9N+x", "�N+x", one, two, box, 16, 16, a, b))
  assert_false(preview_frame("�N+x", "�N+x", one, two, box, 16, 16, a, b))
  assert_false(preview_frame("ab", "ab", one, two, box, 16, 16, a, b))
}

///|
test "one added dot in the margin, a moved glyph or a clipped box cancels a preview" {
  let a = frame_grid()
  let b = frame_grid()
  let patch = example_patch(0)
  let changed = example_patch(0)
  let box = example_box()
  changed[30] = 0
  let fits = fn(p, q) {
    preview_frame("N+x²", "N+x²", a, b, box, 16, 16, p, q)
  }
  assert_false(fits(patch, changed))
  assert_false(fits(changed, patch))
  assert_false(fits(patch, example_patch(2)))
  assert_false(fits(patch, []))
  changed[30] = 256
  assert_false(fits(patch, changed))
  let blank = FixedArray::make(256, 255)
  assert_false(fits(blank, blank))
  for i in 0..<8 {
    let saved = b[i]
    b[i] = b[i] + 5.0
    assert_false(fits(patch, patch))
    b[i] = saved
  }
  for i in 0..<8 {
    let saved = box[i]
    box[i] = box[i] + 2.0
    assert_false(fits(patch, patch))
    box[i] = saved
  }
  assert_true(fits(patch, patch))
  assert_false(
    preview_frame("N+x²", "N+x²", a, b, box, 65535, 65535, patch, patch),
  )
}
