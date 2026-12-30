///|
test "two unique stretches of prose on a page survive a line wrap, not an edit" {
  let s = "We photographed the shoreline on a calm morning during the winter survey. A second team visited the inlet on Thursday.\n" +
    reflow_text("information") +
    "\nThe volunteers have checked each row against the notebooks and produced a fresh copy for the reading room. Local fishers supplied the daily observations."
  let i = run_offset(s, "informationabout")
  let changed = s.replace_all(old="the same", new="the\nsame")
  let a = map_for(s)
  let g = reflow_grid(s)
  let ok = fn(t : String) {
    a.unchanged_interval(i, i + 11, map_for(t), i, i + 11, g, reflow_grid(t))
  }
  assert_true(ok(s))
  assert_true(ok(changed))
  assert_false(ok(s.replace_all(old="information", new="inform ation")))
  assert_false(ok(s.replace_all(old="the same", new="the next")))
  assert_false(
    a.unchanged_interval(i, i + 11, map_for(s, repeat=true), i, i + 11, g, g),
  )
  assert_false(a.unchanged_interval(i, i + 11, a, i, i + 11, g, []))
  assert_false(a.unchanged_interval(i, i + 3, a, i, i + 3, g, g))
}

///|
test "paired flanks can explain an external wrap, never a rewritten word" {
  let draft = fn(word : String, tail : String) {
    trial_record(word, tail~).replace_all(
      old="conservation team",
      new="registration team",
    )
  }
  let key = "ahandwrittennoteinthemargin."
  let check = fn(a : String, b : String) {
    let i = run_offset(a, key)
    let j = run_offset(b, key)
    map_for(a).unchanged_interval(
      i,
      i + key.length(),
      map_for(b),
      j,
      j + key.length(),
      reflow_grid(a),
      reflow_grid(b),
    )
  }
  let a = draft("conservation", "")
  let b = draft("conserv-\nation", "")
  // A ragged short line leaves room for the suffix.
  assert_false(check(a, b))
  assert_false(check(b, a))
  // The same break is defensible in a full column, with neighbours
  // reaching the same gutter and no other use of that compound.
  let full = fn(s : String) {
    s.replace_all(
      old="Five experts in the practice of ",
      new="Five experts and other museum staff now working in the local field practice of ",
    )
  }
  assert_true(check(full(a), full(b)))
  assert_true(check(full(b), full(a)))
  // A compound anywhere, two independent words or a contrary spelling.
  for
    tail in [
      " An entry for conserv-ation.", " A conserv row and an ation entry.", " Some conserv ation.",
    ] {
    assert_false(check(full(a), full(draft("conserv-\nation", tail))))
    assert_false(check(draft("conservation", tail), b))
  }
  assert_false(check(a, b.replace_all(old="accepted", new="rejected")))
  assert_false(check(full(a), full(b).replace_all(old="agreed", new="refused")))
  // In the wider fixture this edit falls outside the 120-character flank.
  assert_true(
    check(full(a), full(b.replace_all(old="accepted", new="rejected"))),
  )
  assert_false(
    check(
      a,
      b
      .replace_all(old="team", new="reviewer")
      .replace_all(old="Five", new="Six"),
    ),
  )
  assert_false(check(a, b.replace_all(old="They", new="they")))
  assert_false(check(a, b.replace_all(old="experts", new="ex perts")))
  assert_false(check(draft("counterpart", ""), draft("counter-\npart", "")))
  let g = reflow_grid(b)
  let t = run_offset(b, "ationagreed")
  g[t * 8] += 98.0
  let k = run_offset(a, key)
  assert_false(
    map_for(a).unchanged_interval(
      k,
      k + key.length(),
      map_for(b),
      k,
      k + key.length(),
      reflow_grid(a),
      g,
    ),
  )
}

///|
test "an external spelling cannot license a cut inside the selection" {
  let a = trial_record("conservation")
  let b = trial_record("conserv-\nation")
  let i = run_offset(a, "conservationagreed")
  let j = run_offset(b, "conserv-ationagreed")
  assert_false(
    map_for(a).unchanged_interval(
      i,
      i + 12,
      map_for(b),
      j,
      j + 13,
      reflow_grid(a),
      reflow_grid(b),
    ),
  )
}
