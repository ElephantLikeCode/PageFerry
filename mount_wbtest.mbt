///|
test "one plate nested in a form, then translated onto a larger page" {
  let dims : FixedArray[Double] = [600.0, 800.0, 620.0, 750.0]
  let frames : FixedArray[Double] = [
    1.0, 0.0, 0.0, 1.0, 24.0, 31.0, 0.0, 0.0, 500.0, 660.0, 0.8, 0.0, 0.0, 0.8, 11.0,
    8.0, 0.0, 0.0, 600.0, 800.0,
  ]
  let before = FixedArray::make(8 * 100, 0.0)
  let after = FixedArray::make(8 * 100, 0.0)
  for i in 0..<100 {
    for j in 0..<6 {
      let t = (i * 2 + j).to_double()
      before[8 * i + j] = t
      after[8 * i + j] = t * 0.8 +
        (if j >= 4 { 0.0 } else if j % 2 == 0 { 35.0 } else { 39.0 })
    }
  }
  let result = mounted_sheet(dims, frames, before, after)
  inspect(result.length(), content="3")
  inspect(
    result[0] == 0.8 && result[1] == 35.0 && result[2] == 39.0,
    content="true",
  )
  frames[18] = 597.0
  inspect(mounted_sheet(dims, frames, before, after).length(), content="0")
  frames[18] = 600.0
  frames[13] = 0.9
  inspect(mounted_sheet(dims, frames, before, after).length(), content="0")
  frames[13] = 0.8
  after[122] += 0.2
  inspect(mounted_sheet(dims, frames, before, after).length(), content="0")
}

///|
test "a translated path that leaves the visible sheet is rejected" {
  let f : FixedArray[Double] = [1.25, 18.0, 30.0, 400.0, 600.0]
  let path : FixedArray[Double] = [30.0, 30.0, 50.0, 380.0]
  let q = mounted_points(f, path)
  inspect(q.length(), content="4")
  inspect(q[0] == 55.5 && q[3] == 505.0, content="true")
  path[3] = 505.0
  inspect(mounted_points(f, path).length(), content="0")
  inspect(mounted_points(f, [1.0, 2.0, 3.0]).length(), content="0")
}
