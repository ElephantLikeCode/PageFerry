///|
test "nested pen bounds, duplicate passes and closed paths" {
  let s : FixedArray[Double] = [
    400.0, 600.0, 1.0, 1.0, 30.0, 12.0, 300.0, 300.0,
  ]
  let path : FixedArray[Double] = [
    1.0, 0.0, 0.0, 0.0, 20.0, 0.0, 0.0, 20.0, 4.0, 0.0, 0.0, 4.0, 1.0, 10.0, 20.0,
    0.0, 10.0, 23.0, 0.0, 16.0, 23.0, 0.0, 16.0, 20.0,
  ]
  let a = pen_window(s, path)
  inspect(a.length(), content="6")
  inspect(
    a[0] == 30.0 && a[1] == 12.0 && a[2] == 50.0 && a[3] == 35.0,
    content="true",
  )
  inspect(a[4] == 98.0 && a[5] == 2.0, content="true")
  for i in 0..<path.length() {
    let old = path[i]
    path[i] = if i % 3 == 0 { 2.0 } else { -0.1 }
    inspect(pen_window(s, path).length(), content="0")
    path[i] = old
  }
  for i in 0..<s.length() {
    let old = s[i]
    s[i] = -0.2
    inspect(pen_window(s, path).length(), content="0")
    s[i] = old
  }
  path[12] = 0.0
  path[0] = 0.0
  inspect(pen_window(s, path).length(), content="0")
}

///|
test "pen shape limits reject a large cover, missing end and hidden vertex" {
  let s : FixedArray[Double] = [300.0, 300.0, 1.0, 1.0, 0.0, 0.0, 280.0, 290.0]
  inspect(
    pen_window(s, [1.0, 3.0, 2.0, 0.0, 180.0, 5.0, 0.0, 3.0, 250.0]).length(),
    content="0",
  )
  inspect(
    pen_window(s, [
      1.0, 2.0, 2.0, 0.0, 22.0, 2.0, 0.0, 2.0, 12.0, 1.0, 22.0, 3.0,
    ]).length(),
    content="0",
  )
  inspect(
    pen_window(s, [1.0, 0.0, 0.0, 0.0, 281.0, 0.0, 0.0, 0.0, 3.0]).length(),
    content="0",
  )
  let many = FixedArray::make(900, 0.0)
  for i in 0..<100 {
    many[i * 9] = 1.0
    many[i * 9 + 4] = 40.0
    many[i * 9 + 8] = 40.0
  }
  inspect(pen_window(s, many).length(), content="0")
}
