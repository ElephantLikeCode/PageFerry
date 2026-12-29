///|
test "only exact whole point bands or an exact underline" {
  let q : FixedArray[Double] = [1.2, 17.3, 16.78, 17.3, 16.78, 25.1, 1.2, 25.1]
  let r : FixedArray[Double] = [0.5, 16.9, 17.3, 26.1]
  let p : FixedArray[Double] = [1.0, 17.0, 16.0, 9.0]
  inspect(marker_band(1, q, r, p), content="true")
  for i in 0..<4 {
    let x = p[i]
    p[i] = x + 0.01
    inspect(marker_band(1, q, r, p), content="false")
    p[i] = x - 1.0
    inspect(marker_band(1, q, r, p), content="false")
    p[i] = x
  }
  inspect(marker_band(2, q, r, [1.2, 17.3, 16.78, 17.3]), content="true")
  inspect(marker_band(2, q, r, [1.2, 17.3, 16.78, 17.4]), content="false")
  inspect(marker_band(3, q, r, p), content="false")
  inspect(marker_band(1, q, r, []), content="false")
  inspect(marker_band(1, q, [0.5, 16.9, 35.0, 26.1], p), content="false")
}

///|
test "every rounded corner belongs to the marked line" {
  let q : FixedArray[Double] = [2.0, 30.0, 40.0, 30.0, 2.0, 10.0, 40.0, 10.0]
  let r : FixedArray[Double] = [2.0, 10.0, 40.0, 30.0]
  let pts : FixedArray[Double] = [
    1.0, 27.0, 1.0, 13.0, 1.0, 13.0, 1.0, 11.343, 2.343, 10.0, 4.0, 10.0, 38.0, 10.0,
    38.0, 10.0, 39.657, 10.0, 41.0, 11.343, 41.0, 13.0, 41.0, 27.0, 41.0, 27.0, 41.0,
    28.657, 39.657, 30.0, 38.0, 30.0, 4.0, 30.0, 4.0, 30.0, 2.343, 30.0, 1.0, 28.657,
    1.0, 27.0,
  ]
  inspect(marker_band(0, q, r, pts), content="true")
  for i in 0..<42 {
    let old = pts[i]
    pts[i] = old + 0.03
    inspect(marker_band(0, q, r, pts), content="false")
    pts[i] = old
  }
}
