///|
fn proof_phrase_pair(
  a : String,
  b : String,
  repeat~ : Bool = false,
  drift~ : Bool = false,
  budget~ : Int32 = 48000000,
) -> Bool {
  let old = map_for(a, repeat~, budget~)
  let next = map_for(b, budget~)
  let i = run_offset(a, "Copiesofthese")
  let j = run_offset(b, "Copiesofthese")
  let k = run_offset(a, "Anychanges")
  let q = run_offset(b, "Anychanges")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  if drift {
    g[(run_offset(a, "surveyabout") - 1) * 8 + 2] += 300.0
  }
  old.retained_phrase(i, k, next, j, q, g, h)
}

///|
test "preserve the printed hyphen in a complete, unique longer passage" {
  let a = reflow_text("field-\nsurvey")
  let b = reflow_text("field-survey")
  assert_true(proof_phrase_pair(a, b))
  assert_false(proof_phrase_pair(b, a))
  assert_false(proof_phrase_pair(a, a))
  assert_false(proof_phrase_pair(b, b))
  assert_false(proof_phrase_pair(a, b, repeat=true))
  assert_false(proof_phrase_pair(a, b, budget=a.length()))
  assert_false(proof_phrase_pair(a, b, drift=true))
}

///|
test "a different glyph, a missing hyphen or alternate spelling blocks the full phrase" {
  let a = reflow_text("field-\nsurvey")
  let b = reflow_text("field-survey")
  for
    alt in [
      "fieldsurvey", "field survey", "field–survey", "field‐survey", "Field-survey",
      "field- survey",
    ] {
    assert_false(proof_phrase_pair(a, reflow_text(alt)))
  }
  assert_false(proof_phrase_pair(a, b + " Other fieldsurvey examples."))
  assert_false(proof_phrase_pair(a + " More field survey records.", b))
  assert_false(
    proof_phrase_pair(reflow_text("non-\nlinear"), reflow_text("non-linear")),
  )
}

///|
test "reject changes on either side even when the selected span is identical" {
  let a = reflow_text("field-\nsurvey")
  let b = reflow_text("field-survey")
  for
    pair in [
      ("county", "school"),
      ("handwritten", "typed"),
      ("20 working", "21 working"),
      ("should", "should not"),
      ("reports should", "reports  SHALL"),
      ("each session", "two sessions"),
      ("the same", "the SAME"),
      ("minutes.", "minutes?"),
      ("must be", "need not be"),
    ] {
    assert_false(proof_phrase_pair(a, b.replace_all(old=pair.0, new=pair.1)))
  }
}

///|
test "both page maps and the entire selected word must remain present" {
  let x = reflow_text("field-\nsurvey")
  let y = reflow_text("field-survey")
  let a = map_for(x)
  let b = map_for(y)
  let i = run_offset(x, "Copiesofthese")
  let j = run_offset(y, "Copiesofthese")
  let stop = run_offset(x, "Anychanges")
  let last = run_offset(y, "Anychanges")
  let g = reflow_grid(x)
  let h = reflow_grid(y)
  for u in [-1, i, stop, 100000] {
    assert_false(a.retained_phrase(u, stop, b, j, last, [], h))
  }
  assert_false(a.retained_phrase(i, stop, b, j, last, g, []))
  assert_false(a.retained_phrase(i, stop, b, j + 1, last, h, g))
  assert_false(a.retained_phrase(i, stop, b, -1, last, g, h))
}

///|
test "a preceding negation outside the original fixed radius must prevent release" {
  let pre = "The recorder checked the western bank at 7 am and filed the signed return before noon.\n"
  let a = reflow_text("field-\nsurvey").replace_all(
    old="Copies of these",
    new=pre + "Copies of these",
  )
  let b = a.replace_all(old="field-\nsurvey", new="field-survey")
  assert_true(proof_phrase_pair(a, b))
  for
    (x, y) in [
      ("checked", "did not check"),
      ("recorder", "supervisor"),
      ("7 am", "8 am"),
      ("recorder", "Recorder"),
    ] {
    assert_false(proof_phrase_pair(a, b.replace_all(old=x, new=y)))
  }
  let c = b.replace_all(old="checked", new="did not check")
  let old = map_for(a)
  let revised = map_for(c)
  let left = run_offset(a, "Copiesofthese")
  let right = run_offset(a, "Anychanges")
  let next = run_offset(c, "Copiesofthese")
  let stop = run_offset(c, "Anychanges")
  guard old.phrase_context(left, right, revised, next, stop)
    is Some((u, v, p, q)) else {
    fail("missing review text")
  }
  assert_true(u != v && v.contains("did not check") && p == q)
  assert_true(old.phrase_context(-1, right, revised, next, stop) is None)
  assert_true(old.phrase_context(left, 100000, revised, next, stop) is None)
}

///|
test "the next long clause must agree through its punctuation" {
  let part = "Any changes must be reported to the local office within twenty working days and signed by the skipper."
  let a = reflow_text("field-\nsurvey").replace_all(
    old="Any changes must be reported to the local office within 20 working days.",
    new=part,
  )
  let b = a.replace_all(old="field-\nsurvey", new="field-survey")
  assert_true(proof_phrase_pair(a, b))
  assert_false(
    proof_phrase_pair(a, b.replace_all(old="and signed", new="but not signed")),
  )
  assert_false(proof_phrase_pair(a, b.replace_all(old="skipper", new="owner")))
}

///|
test "a long margin without a usable boundary or a partial token is not a licence to transfer" {
  let block = "Despite wind and clouds the little ferry kept to its original route for the winter season "
  let left = block + block + block + block + block
  let a = reflow_text("field-\nsurvey").replace_all(
    old="Copies of these",
    new=left + "Copies of these",
  )
  let b = a.replace_all(old="field-\nsurvey", new="field-survey")
  assert_false(proof_phrase_pair(a, b))
  assert_false(proof_phrase_pair(a, b.replace_all(old="ferry", new="boat")))
}
