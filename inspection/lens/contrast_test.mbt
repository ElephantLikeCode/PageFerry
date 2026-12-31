///|
test "the threshold is inclusive in every channel in either direction" {
  for channel in 0..<3 {
    for level in [1, 32, 255] {
      let black : FixedArray[Byte] = [0, 0, 0, 255]
      let colour : FixedArray[Byte] = [0, 0, 0, 255]
      let output : FixedArray[Byte] = [1, 2, 3, 4]
      colour[channel] = (level - 1).to_byte()
      assert_eq(@lens.contrast(black, colour, output, level), Some(0))
      assert_eq(output[0], 164)
      assert_eq(output[3], 255)
      colour[channel] = level.to_byte()
      assert_eq(@lens.contrast(black, colour, output, level), Some(1))
      assert_eq(output[0], 234)
      assert_eq(output[1], 244)
      assert_eq(output[2], 255)
      assert_eq(@lens.contrast(colour, black, output, level), Some(1))
      assert_true(output[2] > output[0])
      assert_eq(output[3], 255)
      assert_eq(colour[channel], level.to_byte())
      assert_eq(black[channel], 0)
    }
  }
}

///|
test "a corrupt last pixel cannot leave a partial difference on display" {
  let blank : FixedArray[Byte] = FixedArray::make(8, 255)
  let bad : FixedArray[Byte] = [0, 0, 0, 255, 0, 0, 0, 254]
  let out : FixedArray[Byte] = FixedArray::make(8, 61)
  for limit in [-1, 0, 256] {
    assert_eq(@lens.contrast(blank, blank, out, limit), None)
  }
  assert_eq(@lens.contrast(bad, blank, out, 32), None)
  assert_eq(@lens.contrast(blank, bad, out, 32), None)
  assert_eq(@lens.contrast(blank, [], out, 32), None)
  assert_eq(@lens.contrast(blank, blank, [], 32), None)
  assert_eq(@lens.contrast([], [], [], 32), None)
  assert_eq(@lens.contrast([255], [255], [0], 32), None)
  for i in 0..<out.length() {
    assert_eq(out[i], 61)
  }
}

///|
test "a white page stays white and simultaneous changes count once" {
  let prior : FixedArray[Byte] = FixedArray::make(12, 255)
  let next : FixedArray[Byte] = [
    255, 255, 255, 255, 0, 0, 0, 255, 224, 224, 224, 255,
  ]
  let out : FixedArray[Byte] = FixedArray::make(12, 0)
  assert_eq(@lens.contrast(prior, next, out, 32), Some(1))
  for i in [0, 1, 2, 3, 7, 8, 9, 10, 11] {
    assert_eq(out[i], 255)
  }
  assert_eq(out[4], 16)
  assert_eq(out[5], 65)
  assert_eq(out[6], 112)
}

///|
test "overlong strips are rejected without drawing" {
  let large : FixedArray[Byte] = FixedArray::make(4 * 1024 * 1024 + 4, 255)
  assert_eq(@lens.contrast(large, large, large, 32), None)
}
