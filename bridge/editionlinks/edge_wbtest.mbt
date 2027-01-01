///|
fn cjk_test_line(x : Double, drop : Double) -> FixedArray[Double] {
  [
    x,
    24.0,
    x + 9.0,
    24.0,
    0.0,
    9.0,
    0.8,
    -0.2,
    x + 9.0,
    24.0,
    x + 18.0,
    24.0,
    0.0,
    9.0,
    0.8,
    -0.2,
    x + 18.0 - drop,
    24.0,
    x + 27.0 - drop,
    24.0,
    0.0,
    9.0,
    0.8,
    -0.2,
  ]
}

///|
test "a full stop ties the next centre in both editions" {
  let a = cjk_test_line(0.0, 4.5)
  let b = cjk_test_line(31.0, 4.5)
  let saved : FixedArray[Double] = [
    0.0, 31.2, 18.0, 31.2, 0.0, 22.2, 18.0, 22.2,
  ]
  for token in ["。”", "。（", "。」"] {
    assert_true(coincident_edge(a, b, saved, 3, 3, token))
  }
  assert_false(coincident_edge(a, b, saved, 3, 3, "字”"))
  assert_false(coincident_edge(a, b, saved, 3, 3, ".3"))
  assert_false(coincident_edge(a, b, saved, 2, 3, "。”"))
  assert_false(coincident_edge(a, b, saved, 3, 4, "。”"))
  assert_false(
    coincident_edge(a, cjk_test_line(5.0, 0.0), saved, 3, 3, "。”"),
  )
  assert_false(
    coincident_edge(cjk_test_line(0.0, 4.55), b, saved, 3, 3, "。”"),
  )
}

///|
test "respect a deliberately highlighted quote and reject a partial edge" {
  let g = cjk_test_line(0.0, 4.5)
  for end in [22.5, 18.15, 17.5, 11.0] {
    let saved : FixedArray[Double] = [
      0.0, 31.2, end, 31.2, 0.0, 22.2, end, 22.2,
    ]
    assert_false(coincident_edge(g, g, saved, 3, 3, "。”"))
  }
  assert_false(coincident_edge(g, g, [], 3, 3, "。”"))
}

///|
test "only one footnote mark may change" {
  assert_true(
    single_byline_mark(
      "林青∗，李舟，王东∗", "林青，李舟，王东∗",
    ),
  )
  assert_true(single_byline_mark("Lee, Lin", "Lee, Lin*"))
  assert_true(single_byline_mark("Lee†, Lin", "Lee, Lin"))
  assert_false(single_byline_mark("Lin, Lee", "Lee*, Lin"))
  assert_false(single_byline_mark("Lee, Lin", "Lee1, Lin"))
  assert_false(single_byline_mark("Lee, Lin", "Lee, Lin"))
  assert_false(single_byline_mark("Lee*, Lin", "Lee, Lin*"))
  assert_false(single_byline_mark("Lee*, Lin*", "Lee, Lin"))
  assert_false(single_byline_mark("*Lee, Lin", "Lee, Lin"))
}
