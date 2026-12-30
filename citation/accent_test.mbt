///|
test "a raised accent may precede the leftmost letter of a formula" {
  let g : FixedArray[Double] = [
    6, 12.5, 11, 12.5, 0, 10, 0.75, -0.25, 4, 10, 12, 10, 0, 10, 0.75, -0.25,
  ]
  let h : FixedArray[Double] = [
    24, 42.5, 29, 42.5, 0, 10, 0.75, -0.25, 22, 40, 30, 40, 0, 10, 0.75, -0.25,
  ]
  assert_true(@citation.accented_origin(g, h, 0, 0, "ˆh", "ˆh", 4, 1))
  assert_false(@citation.accented_origin(g, h, 0, 0, "ˆh", "ˆq", 4, 1))
  assert_false(@citation.accented_origin(g, h, 0, 0, "eh", "eh", 4, 1))
  assert_false(@citation.accented_origin(g, h, 0, 0, "ˆh", "ˆh", 3, 1))
  assert_false(@citation.accented_origin(g, h, 0, 1, "ˆh", "ˆh", 4, 1))
  assert_false(@citation.accented_origin(g, h, -1, 0, "ˆh", "ˆh", 4, 1))
  assert_false(@citation.accented_origin(g, h, 0, 0, "ˆh", "ˆh", 4, 0))
  h[0] += 0.2
  assert_false(@citation.accented_origin(g, h, 0, 0, "ˆh", "ˆh", 4, 1))
  h[0] -= 0.2
  h[1] = h[9]
  h[3] = h[9]
  assert_false(@citation.accented_origin(g, h, 0, 0, "ˆh", "ˆh", 4, 1))
}
