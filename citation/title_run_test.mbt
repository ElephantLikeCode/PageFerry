///|
test "earlier lines outside a shared numbered section may differ" {
  let title = "3.2 Critical assumptions of the field study"
  let a = "Staff notes from the editor.\n" +
    title +
    "\n" +
    reflow_text("infor-\nmation")
  let b = "Additional notes.\n" + title + "\n" + reflow_text("information")
  let u = map_for(a)
  let i = run_offset(a, "mationabout")
  let k = run_offset(a, "astheoriginal")
  let j = run_offset(b, "mationabout")
  let l = run_offset(b, "astheoriginal")
  assert_true(u.same_title_run(i, k, map_for(b), j, l, title))
  assert_false(u.same_title_run(i, k, map_for(b, repeat=true), j, l, title))
  for
    s in [
      b.replace_all(old="3.2", new="4.2"),
      b.replace_all(old="county", new="island"),
      b.replace_all(old="local office", new="press office"),
      b.replace_all(old="\n3.2", new=" 3.2"),
    ] {
    assert_false(u.same_title_run(i, k, map_for(s), j, l, title))
  }
}
