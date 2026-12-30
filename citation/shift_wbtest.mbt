///|
test "a small selection can move across an inserted chapter only with two full flanks" {
  let (old, a) = run_fixture(8)
  let (next, b) = run_fixture(26)
  let u = PassageIndex::new([a.page.text])
  let v = PassageIndex::new([b.page.text])
  let s = a.page.passage(a.first, a.first + 11).unwrap()
  let t = b.page.passage(b.first, b.first + 11).unwrap()
  assert_true(s.running_header(t, 8, 26, old, next, u, v))
  let (revised, d) = run_fixture(26, words="east window")
  let r = d.page.passage(d.first, d.first + 11).unwrap()
  assert_false(
    s.running_header(
      r,
      8,
      26,
      old,
      revised,
      u,
      PassageIndex::new([d.page.text]),
    ),
  )
  let e = a.page.passage(a.first, a.first + 3).unwrap()
  let f = b.page.passage(b.first, b.first + 3).unwrap()
  assert_false(e.running_header(f, 8, 26, old, next, u, v))
}
