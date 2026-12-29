///|
test "rebuild a cap only when its endpoints and envelope match the selection" {
  let q : FixedArray[Double] = [
    30.0, 112.0, 95.0, 112.0, 30.0, 100.0, 95.0, 100.0,
  ]
  let r : FixedArray[Double] = [26.7966, 99.625, 98.2034, 112.375]
  let p : FixedArray[Double] = [
    0.75, 30.0, 100.0, 27.17157, 102.82843, 27.17157, 109.17157, 30.0, 112.0, 95.0,
    112.0, 97.82843, 109.17157, 97.82843, 102.82843, 95.0, 100.0,
  ]
  inspect(selection_outline(true, q, r, p), content="true")
  for j in 0..<p.length() {
    let x = p[j]
    p[j] = x + 0.05
    inspect(selection_outline(true, q, r, p), content="false")
    p[j] = x
  }
  inspect(selection_outline(false, q, r, p), content="false")
  for j in 0..<4 {
    let x = r[j]
    r[j] = x - 0.1
    inspect(selection_outline(true, q, r, p), content="false")
    r[j] = x
  }
}

///|
test "two baselines must follow all the original rows, in order" {
  let q : FixedArray[Double] = [
    14.0, 32.0, 52.0, 32.0, 14.0, 18.0, 52.0, 18.0, 18.0, 18.0, 84.0, 18.0, 18.0,
    4.0, 84.0, 4.0,
  ]
  let box : FixedArray[Double] = [9.8252, 3.125, 88.1748, 32.875]
  let path : FixedArray[Double] = [
    0.875, 14.0, 20.0, 52.0, 20.0, 18.0, 6.0, 84.0, 6.0,
  ]
  inspect(selection_outline(false, q, box, path), content="true")
  path[6] = 6.2
  inspect(selection_outline(false, q, box, path), content="false")
  path[6] = 6.0
  q[12] = 18.2
  inspect(selection_outline(false, q, box, path), content="false")
  inspect(selection_outline(false, [], box, path), content="false")
  inspect(selection_outline(false, q, [], path), content="false")
  inspect(selection_outline(false, q, box, []), content="false")
}

///|
test "a multi-line highlight with a heading and a smaller line" {
  let q : FixedArray[Double] = [
    30.0, 112.0, 95.0, 112.0, 30.0, 100.0, 95.0, 100.0, 32.0, 98.0, 92.0, 98.0, 32.0,
    89.0, 92.0, 89.0,
  ]
  let r : FixedArray[Double] = [26.7966, 88.71875, 98.2034, 112.375]
  let p : FixedArray[Double] = [
    0.75, 30.0, 100.0, 27.17157, 102.82843, 27.17157, 109.17157, 30.0, 112.0, 95.0,
    112.0, 97.82843, 109.17157, 97.82843, 102.82843, 95.0, 100.0, 32.0, 89.0, 29.8786,
    91.1214, 29.8786, 95.8786, 32.0, 98.0, 92.0, 98.0, 94.1214, 95.8786, 94.1214,
    91.1214, 92.0, 89.0,
  ]
  inspect(selection_outline(true, q, r, p), content="true")
  p[0] = 0.69
  inspect(selection_outline(true, q, r, p), content="false")
  p[0] = 0.5625
  p[23] = 32.2
  inspect(selection_outline(true, q, r, p), content="false")
}
