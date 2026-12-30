///|
test "a space in a neighbouring equation may yield a suggestion, never a spelling proof" {
  let left = "This field study was conducted in the second year under a con"
  let quote = "dition that the authors reported the average of every available measurement from the second instrument."
  let right = " The value of x y in this estimate remained unchanged over time."
  let a = left + "-\n" + quote + right
  let b = left + quote + right.replace_all(old="x y", new="xy")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "ditionthat")
  let j = run_offset(b, "ditionthat")
  let k = run_offset(a, "Thevalue")
  let l = run_offset(b, "Thevalue")
  assert_true(u.suggest(i, k, v) == None)
  assert_true(
    u.island_page(i, k, @citation.SpellingBook::new([b]).unwrap()) == Some(0),
  )
  assert_true(u.fit_island(i, k, v) == Some((j, l)))
  assert_true(v.fit_island(j, l, u) == Some((i, k)))
  assert_true(
    u.island_page(i, k, @citation.SpellingBook::new([b, b]).unwrap()) == None,
  )
  assert_true(u.fit_island(i, k, map_for(b, repeat=true)) == None)
  assert_true(u.fit_island(i, k, map_for(a)) == None)
  assert_true(u.fit_island(i, i + 20, v) == None)
  for
    other in [
      b.replace_all(old="xy", new="xz"),
      b.replace_all(old="authors", new="auth ors"),
      b.replace_all(old="the second instrument", new="the third instrument"),
      b.replace_all(old="value of", new="valueof"),
      b.replace_all(old="under a", new="undera"),
    ] {
    assert_true(u.fit_island(i, k, map_for(other)) == None)
  }
}
