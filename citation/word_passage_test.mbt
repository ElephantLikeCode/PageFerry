///|
test "a whole-word passage keeps both attestation and geometry requirements" {
  let a = reflow_text("infor-\nmation")
  let b = reflow_text("information")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "infor-mationabout")
  let j = run_offset(b, "informationabout")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  let k = run_offset(a, "Copies")
  assert_true(u.word_passage(i, i + 12, v, j, j + 11, -1, -1, g, h))
  assert_true(v.word_passage(j, j + 11, u, i, i + 12, k, k, h, g))
  assert_false(u.word_passage(i, i + 12, v, j, j + 11, 0, k, g, h))
  assert_false(u.word_passage(i, i + 12, v, j, j + 11, k + 1, k, g, h))
  assert_false(u.word_passage(i, i + 12, v, j, j + 11, -2, k, g, h))
  assert_false(u.word_passage(i, i + 12, v, j, j + 11, k, j, g, h))
  assert_false(u.word_passage(i, i + 12, v, j, j + 11, -1, -1, g, []))
  assert_false(
    u.word_passage(i, i + 12, map_for(b, repeat=true), j, j + 11, -1, -1, g, h),
  )
  for
    alt in [
      b + "\nMore infor-mation.",
      b.replace_all(old="20 working", new="12 working"),
      b.replace_all(old="about each", new="about this"),
      b.replace_all(old="collection", new="comparison"),
    ] {
    assert_false(
      u.word_passage(
        i,
        i + 12,
        map_for(alt),
        j,
        j + 11,
        -1,
        -1,
        g,
        reflow_grid(alt),
      ),
    )
  }
  h[(j + 2) * 8] += 12.0
  assert_false(u.word_passage(i, i + 12, v, j, j + 11, -1, -1, g, h))
}
