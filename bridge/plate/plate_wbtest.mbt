///|
test "a clipped plate is never inferred from margins alone" {
  let size : FixedArray[Double] = [600.0, 800.0, 620.0, 720.0]
  let trace : FixedArray[Double] = [
    0.8, 0.0, 0.0, 0.8, 30.0, 40.0, 0.0, 0.0, 600.0, 800.0, 1.0, 0.0, 0.0, 1.0, 0.0,
    0.0, 0.0, 0.0, 600.0, 800.0,
  ]
  inspect(frame(size, trace).length(), content="3")
  for k in [1, 2, 3, 6, 7, 11, 12, 13, 16, 17, 18, 19] {
    trace[k] += 1.0
    inspect(frame(size, trace).length(), content="0")
    trace[k] -= 1.0
  }
  trace[18] = 600.0
  trace[8] = 599.9
  inspect(frame(size, trace).length(), content="0")
  trace[8] = 600.0
  trace[4] = 151.0
  inspect(frame(size, trace).length(), content="0")
}

///|
test "only a clipped line end may be absent from the original text grid" {
  let size : FixedArray[Double] = [600.0, 800.0, 620.0, 720.0]
  let trace : FixedArray[Double] = [
    0.8, 0.0, 0.0, 0.8, 30.0, 40.0, 0.0, 0.0, 600.0, 800.0,
  ]
  let a = FixedArray::make(640, 0.0)
  let b = FixedArray::make(648, 0.0)
  for i in 0..<81 {
    let x = 47.0 + 7.0 * i.to_double()
    let g : FixedArray[Double] = [x, 100.0, x + 7.0, 100.0, 0.0, 10.0]
    for j in 0..<6 {
      if i < 80 {
        a[i * 8 + j] = g[j]
      }
      let d = if j >= 4 { 0.0 } else if j % 2 == 0 { 30.0 } else { 40.0 }
      b[i * 8 + j] = g[j] * 0.8 + d
    }
  }
  inspect(retained(size, trace, a, b).length(), content="80")
  b[640] = 509.99
  inspect(retained(size, trace, a, b).length(), content="0")
  b[640] = 515.6
  b[13] = 15.0
  inspect(retained(size, trace, a, b).length(), content="0")
}

///|
test "a duplicate or barely changed scan vetoes a proposed placement" {
  let g = FixedArray::make(2048, 0.0)
  inspect(isolated_background(g, 0), content="false")
  for j in 0..<1024 {
    g[j] = (j % 30).to_double()
  }
  inspect(isolated_background(g, 0), content="true")
  for j in 0..<1024 {
    g[j + 1024] = g[j]
  }
  inspect(isolated_background(g, 0), content="false")
  g[1024] = 7.5
  inspect(isolated_background(g, 0), content="false")
}
