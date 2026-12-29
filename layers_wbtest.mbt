///|
test "a shift needs distributed, consistent evidence" {
  let f = FixedArray::make(400, 0.0)
  for i in 0..<100 {
    let j = 4 * i
    f[j] = (i % 10 * 30).to_double()
    f[j + 1] = (i / 10 * 50).to_double()
    f[j + 2] = f[j] + 0.25
    f[j + 3] = f[j + 1] - 0.1
  }
  let result = layer_translation(f, 430.0, 640.0)
  inspect(result.length(), content="3")
  inspect(result[0] == 0.25, content="true")
  for i in 5..<85 {
    f[4 * i + 1] += 55.0
  }
  inspect(layer_translation(f, 430.0, 640.0).length(), content="0")
  inspect(
    layer_translation(FixedArray::make(400, 1.0), 430.0, 640.0).length(),
    content="0",
  )
}

///|
test "the visible marks must agree in two independent renders" {
  let base : FixedArray[Byte] = FixedArray::make(4096, 255)
  let ink : FixedArray[Byte] = FixedArray::make(4096, 255)
  let other : FixedArray[Byte] = FixedArray::make(4096, 255)
  for i in 0..<100 {
    ink[i * 4] = 25
    other[4 * i + 1700] = 25
  }
  inspect(layer_evidence(ink, base, base, ink)[2] == 1.0, content="true")
  inspect(layer_evidence(ink, base, base, other)[2] == 0.0, content="true")
  inspect(layer_evidence(ink, base, base, base).length(), content="0")
}
