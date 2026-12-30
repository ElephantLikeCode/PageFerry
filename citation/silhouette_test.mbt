///|
/// Synthetic crops, independent of the renderer and of the study inputs.
fn strip_outline(
  dot~ : Bool = false,
  inside~ : Bool = true,
) -> FixedArray[Int32] {
  let low = if dot { 14 } else { 32 }
  let high = if dot { 47 } else { 95 }
  FixedArray::makei(10240, i => {
    let x = i % 64
    let y = i / 64
    if x >= 6 &&
      x < 58 &&
      y >= low &&
      y <= high &&
      (
        x < 10 ||
        x >= 54 ||
        y < low + 4 ||
        y > high - 4 ||
        (dot && inside && x >= 28 && x < 36 && y >= 27 && y <= 34)
      ) {
      1
    } else {
      0
    }
  })
}

///|
fn strip_trial(
  mode : Int32,
  left : FixedArray[Int32],
  right : FixedArray[Int32],
  saved~ : FixedArray[Double] = [4, 31, 28, 31, 4, 17, 28, 17],
  from~ : FixedArray[Double] = operator_run(),
  to~ : FixedArray[Double] = operator_run(),
) -> FixedArray[Double] {
  @citation.measured_strip(from, to, 2, 2, saved, 1, left, right, mode)
}

///|
test "the visible ink lies below the PDF's reported ascent" {
  let mask = strip_outline()
  for mode in [1, 2] {
    let out = strip_trial(mode, mask, mask)
    assert_eq(out.length(), 8)
    assert_eq(out[0], 18)
    assert_eq(out[2], 28)
    assert_true(out[1] > 27.5 && out[5] < 17.55)
    let g = operator_run()
    g[24] = 26
    assert_eq(strip_trial(mode, mask, mask, to=g).length(), 0)
    g[24] = 29
    g[21] = 11
    assert_eq(strip_trial(mode, mask, mask, to=g).length(), 0)
  }
  let clipped : FixedArray[Double] = [4, 31, 28, 31, 4, 22, 28, 22]
  assert_eq(strip_trial(1, mask, mask, saved=clipped).length(), 0)
  assert_eq(strip_trial(2, mask, mask, saved=clipped).length(), 0)
  assert_eq(strip_trial(0, mask, mask).length(), 0)
  assert_eq(strip_trial(5, mask, mask).length(), 0)
}

///|
test "reject a different drawing or an interrupted cut even at matching coordinates" {
  let mask = strip_outline()
  let other = mask.copy()
  for j in 32..<96 {
    for x in 28..<36 {
      other[j * 64 + x] = 1
    }
  }
  assert_eq(strip_trial(1, mask, other).length(), 0)
  assert_eq(strip_trial(1, mask, []).length(), 0)
  for bad in [0, 1, 2] {
    let m = mask.copy()
    if bad == 0 {
      m[0] = 2
    }
    if bad == 1 {
      m[28 * 64 + 14] = 1
    }
    if bad == 2 {
      m[80 * 64] = 1
    }
    assert_eq(strip_trial(1, m, m).length(), 0)
  }
}

///|
test "the last radical touches neither line of the old two-line annotation" {
  let ink = strip_outline()
  let saved : FixedArray[Double] = [
    4, 49, 30, 49, 4, 40, 30, 40, 4, 26, 15, 26, 4, 18, 15, 18,
  ]
  assert_eq(strip_trial(3, ink, ink, saved~).length(), 8)
  saved[1] = 29
  saved[3] = 29
  saved[5] = 22
  saved[7] = 22
  assert_eq(strip_trial(3, ink, ink, saved~).length(), 0)
  assert_eq(strip_trial(3, ink, ink).length(), 0)
}

///|
test "require two consistent crops and free space for an unindexed dotted ring" {
  let a = operator_run()
  a[24] = 38
  a[26] = 42
  let b = a.copy()
  let q : FixedArray[Double] = [4, 32, 34, 32, 4, 18, 34, 18]
  let ink = strip_outline(dot=true)
  let out = strip_trial(4, ink, ink, from=a, to=b, saved=q)
  assert_eq(out.length(), 8)
  assert_eq(out[0], 28)
  assert_eq(out[2], 34)
  let empty = strip_outline(dot=true, inside=false)
  assert_eq(strip_trial(4, empty, empty, from=a, to=b, saved=q).length(), 0)
  b[24] = 30
  b[25] = 25
  b[27] = 25
  assert_eq(strip_trial(4, ink, ink, from=a, to=b, saved=q).length(), 0)
}
