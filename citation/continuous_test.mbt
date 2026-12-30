///|
test "recognize a single passage even if its boundary words recur" {
  let a = trial_record("conserv-\nation")
  let b = trial_record("conservation")
  let key = "ofconserv-ationagreedtopreservethecover."
  let k = run_offset(a, key)
  let q = run_offset(b, "ofconservationagreedtopreservethecover.")
  let left = map_for(a)
  let right = map_for(b)
  let got = left.continuous_quote(k, k + key.length(), right).unwrap()
  assert_eq(got.0, q)
  assert_eq(got.1, q + key.length() - 1)
  let back = right.continuous_quote(got.0, got.1, left).unwrap()
  assert_eq(back.0, k)
  assert_eq(back.1, k + key.length())
  for
    changed in [
      map_for(b, repeat=true),
      map_for(b.replace_all(old="agreed", new="declined")),
      map_for(a),
    ] {
    assert_true(left.continuous_quote(k, k + key.length(), changed) is None)
  }
  assert_true(left.continuous_quote(k - 600, k, right) is None)
  assert_true(left.continuous_quote(k, k + 10, right) is None)
}

///|
test "two long margins can only explain genuine line breaks" {
  let a = trial_record("conservation")
  let b = trial_record("conserv-\nation")
  let key = "ahandwrittennoteinthemargin."
  let k = run_offset(a, key)
  let check = fn(s : String, t : String) {
    map_for(s).paired_margins(
      k,
      k + key.length(),
      map_for(t),
      k,
      k + key.length(),
      reflow_grid(s),
      reflow_grid(t),
    )
  }
  assert_true(check(a, b))
  assert_true(check(b, a))
  assert_false(check(a, a))
  assert_false(check(a, trial_record("conserv-\nation", after="rejected")))
  assert_false(check(a, b.replace_all(old="year", new="Year")))
  assert_false(check(a, b.replace_all(old="practice", new="practice.")))
  assert_false(
    map_for(a).paired_margins(
      k,
      k + key.length(),
      map_for(b, repeat=true),
      k,
      k + key.length(),
      reflow_grid(a),
      reflow_grid(b),
    ),
  )
  assert_false(
    map_for(a).paired_margins(
      k,
      k + key.length(),
      map_for(b),
      k,
      k + key.length(),
      [],
      [],
    ),
  )
}
