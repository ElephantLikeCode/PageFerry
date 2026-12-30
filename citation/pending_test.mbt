///|
test "a short matched context can explain a pending word without approving it" {
  let old = reflow_text("infor-\nmation")
  let fresh = reflow_text("information")
  let a = map_for(old, budget=old.length())
  let b = map_for(fresh, budget=fresh.length())
  let i = run_offset(old, "infor-mationabout")
  let j = run_offset(fresh, "informationabout")
  let t = Some(("infor-↵mation", "information"))
  assert_eq(a.pending_break(i, i + 12, b, j, j + 11), t)
  assert_eq(
    b.pending_break(j, j + 11, a, i, i + 12),
    Some(("information", "infor-↵mation")),
  )
  assert_eq(a.pending_break(i, i + 12, a, i, i + 12), None)
  assert_eq(a.pending_break(i, i + 11, b, j, j + 11), None)
  assert_eq(a.pending_break(i, i + 12, b, -1, j + 11), None)
  let text = fresh.replace_all(old="each session", new="some session")
  let changed = map_for(text)
  assert_eq(a.pending_break(i, i + 12, changed, j, j + 11), None)
  assert_eq(
    a.compare_wrap(i, i + 12, b, j, j + 11, [], []),
    @citation.Unresolved,
  )
}
