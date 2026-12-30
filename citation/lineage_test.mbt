///|
test "a repeated reading must retain the exact line endings on both sides" {
  let s = reflow_text("information")
  let t = reflow_text("infor-\nmation")
  let i = run_offset(s, "informationabout")
  let j = run_offset(t, "infor-mationabout")
  let a = map_for(s)
  let b = map_for(t)
  assert_true(a.same_lines(i, i + 11, map_for(s), i, i + 11))
  assert_false(a.same_lines(i, i + 11, b, j, j + 12))
  assert_false(a.same_lines(i, i + 11, map_for(s, repeat=true), i, i + 11))
  assert_false(a.same_lines(i, i + 11, a, i, i + 10))
  let u = s.replace_all(old="\n", new=" ")
  let f = map_for(u)
  assert_false(f.same_lines(i, i + 11, f, i, i + 11))
  assert_false(a.same_lines(-1, 7, a, i, i + 11))
}
