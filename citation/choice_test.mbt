///|
test "ranking restores a literal range at a visible line end, not the longer one" {
  let raw = reflow_text("comparison")
  let other = reflow_text("com-\nparison")
  let x = run_offset(raw, "samecomparison")
  let y = run_offset(other, "samecom-")
  let a = map_for(raw)
  let b = map_for(other)
  assert_true(a.review_quote(x, x + 7, b, y, y + 7))
  assert_false(a.review_quote(x, x + 7, b, y, y + 8))
  assert_true(b.review_quote(y, y + 7, a, x, x + 7))
  assert_false(b.review_quote(y, y + 8, a, x, x + 7))
}

///|
test "two witnesses must both be unique, regardless of candidate order" {
  let raw = reflow_text("conditions")
  let x = run_offset(raw, "conditions")
  let a = map_for(raw)
  let b = map_for(raw, repeat=true)
  assert_true(a.review_quote(x, x + 10, a, x, x + 10))
  assert_false(a.review_quote(x, x + 10, b, x, x + 10))
  assert_false(b.review_quote(x, x + 10, a, x, x + 10))
  let limited = map_for(raw, budget=raw.length() + 5)
  assert_true(a.review_quote(x, x + 10, limited, x, x + 10))
  assert_false(a.review_quote(x, x + 9, limited, x, x + 9))
  assert_false(a.review_quote(x, x + 3, a, x, x + 3))
  assert_false(a.review_quote(-1, 10, a, 0, 10))
  assert_false(a.review_quote(0, 10, a, 0, 10))
  assert_false(a.review_quote(x, x + 10, a, x + 1, x + 11))
}

///|
test "a nearby negation or changed symbol must remain unresolved" {
  let raw = reflow_text("conditions")
  let x = run_offset(raw, "conditions")
  let a = map_for(raw)
  for
    alternate in [
      raw.replace_all(old="the same", new="not the same"),
      raw.replace_all(old="about each", new="about no"),
      raw.replace_all(old="same ", new="same: "),
      raw.replace_all(old="same ", new="same \u{202e}"),
      raw.replace_all(old="conditions", new="Conditions"),
      raw.replace_all(old="conditions", new="con ditions"),
    ] {
    let y = run_offset(alternate, "about") - 10
    assert_false(a.review_quote(x, x + 10, map_for(alternate), y, y + 10))
  }
}

///|
test "an uneven frame still needs matching text on its shorter side" {
  let raw = reflow_text("conditions")
  let x = run_offset(raw, "conditions")
  let a = map_for(raw)
  let distant = raw.replace_all(old="reports should", new="reports would")
  let y = run_offset(distant, "conditions")
  assert_true(a.review_quote(x, x + 10, map_for(distant), y, y + 10))
  let nearer = raw.replace_all(old="same", new="last")
  assert_false(a.review_quote(x, x + 10, map_for(nearer), x, x + 10))
}
