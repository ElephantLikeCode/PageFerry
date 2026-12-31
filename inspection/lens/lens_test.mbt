///|
test "keep both lines in view even when they are short and far apart" {
  let q : FixedArray[Double] = [
    404.0, 65.0, 505.0, 65.0, 404.0, 77.0, 505.0, 77.0, 60.0, 81.0, 105.0, 81.0,
    60.0, 93.0, 105.0, 93.0,
  ]
  let v = @lens.window(610.0, 790.0, q, Whole, false).unwrap()
  assert_true(v.left <= 60.0 && v.left + v.width >= 505.0)
  assert_true(v.top <= 65.0 && v.top + v.height >= 93.0)
  let start = @lens.window(610.0, 790.0, q, FirstLeft, true).unwrap()
  let dash = @lens.window(610.0, 790.0, q, FirstRight, true).unwrap()
  let end = @lens.window(610.0, 790.0, q, LastRight, true).unwrap()
  assert_true(start.left < dash.left && start.left <= 404.0)
  assert_true(dash.left < 505.0 && dash.left + dash.width > 505.0)
  assert_true(end.left <= 105.0 && end.left + end.width >= 105.0)
  assert_true(end.left < start.left && start.width < v.width)
}

///|
test "fit a tiny page and clamp slightly cropped highlights at both edges" {
  let q : FixedArray[Double] = [-0.2, 2.0, 20.5, 2.0, -0.2, 9.0, 20.5, 9.0]
  let modes : Array[@lens.Focus] = [Whole, FirstLeft, FirstRight, LastRight]
  for focus in modes {
    let v = @lens.window(20.0, 10.0, q, focus, true).unwrap()
    assert_true(
      v.left >= 0.0 &&
      v.top >= 0.0 &&
      v.left + v.width <= 20.0 &&
      v.top + v.height <= 10.0,
    )
  }
}

///|
test "skip malformed or off-page coordinates even when zooming another line" {
  let q : FixedArray[Double] = [5.0, 3.0, 40.0, 3.0, 5.0, 15.0, 40.0, 15.0]
  assert_true(@lens.window(0.0, 20.0, q, Whole, true) is None)
  assert_true(@lens.window(4.0, 60.0, q, FirstLeft, false) is None)
  assert_true(@lens.window(88.0, 60.0, [1.0], Whole, false) is None)
  assert_true(
    @lens.window(88.0, 60.0, FixedArray::make(16008, 1.0), Whole, true) is None,
  )
  let bad = FixedArray::makei(16, i => q[i % 8])
  bad[14] = 0.0 / 0.0
  assert_true(@lens.window(88.0, 60.0, bad, FirstLeft, false) is None)
  bad[14] = 40.0
  bad[11] = 1.0 / 0.0
  assert_true(@lens.window(88.0, 60.0, bad, LastRight, false) is None)
  let flat : FixedArray[Double] = [1.0, 4.0, 3.0, 4.0, 1.0, 4.0, 3.0, 4.0]
  assert_true(@lens.window(88.0, 60.0, flat, Whole, false) is None)
}
