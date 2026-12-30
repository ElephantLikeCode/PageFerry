///|
fn map_for(
  s : String,
  repeat~ : Bool = false,
  budget~ : Int32 = 48000000,
) -> @citation.ReflowPage {
  let lines = []
  let offsets = []
  let mut start = true
  let search = StringBuilder()
  let mut i = 0
  for c in s {
    if c == '\n' {
      start = true
    } else if c != ' ' {
      if start {
        lines.push(offsets.length())
        start = false
      }
      let t = if c == 'ﬁ' { "fi" } else { c.to_string() }
      search.write_string(t)
      for _ in 0..<t.length() {
        offsets.push(i)
      }
    }
    i += if c.to_int() > 0xffff { 2 } else { 1 }
  }
  offsets.push(s.length())
  let page = @citation.PrintedPage::from_layout(
    search.to_string(),
    s,
    FixedArray::makei(offsets.length(), i => offsets[i]),
    FixedArray::makei(lines.length(), i => lines[i]),
  ).unwrap()
  let book = @citation.SpellingBook::new(
    if repeat {
      [s, s]
    } else {
      [s]
    },
    budget~,
  ).unwrap()
  book.reflow_page(0, page).unwrap()
}

///|
fn reflow_text(word : String) -> String {
  "The information desk near the archive has been open since early spring.\n" +
  "The county maintains a collection of the handwritten staff reports.\n" +
  "Copies of these reports should contain the same " +
  word +
  " about each session as the original minutes.\n" +
  "Any changes must be reported to the local office within 20 working days.\n" +
  "Keep the original letter with the other documents for a further year."
}

///|
fn run_offset(s : String, key : String) -> Int32 {
  s
  .replace_all(old=" ", new="")
  .replace_all(old="\n", new="")
  .find(key[:])
  .unwrap()
}

///|
test "a highlight starting halfway through a word survives two different line breaks" {
  let a = reflow_text("infor-\nmation")
  let b = reflow_text("informa-\ntion")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "mationabout")
  let j = run_offset(b, "ma-tionabout")
  let end = run_offset(a, "astheoriginal")
  let stop = run_offset(b, "astheoriginal")
  assert_true(end - i + 1 == stop - j)
  assert_true(u.suggest(i, end, v) == Some((j, stop)))
  assert_true(v.suggest(j, stop, u) == Some((i, end)))
  assert_true(
    u.break_example(i, end, v, j, stop) ==
    Some(("infor-↵mation", "informa-↵tion")),
  )
  assert_true(
    v.break_example(j, stop, u, i, end) ==
    Some(("informa-↵tion", "infor-↵mation")),
  )
  assert_true(u.break_example(i, end, u, i, end) is None)
  assert_true(u.break_example(i, end, v, j, stop - 1) is None)
  assert_true(
    u.compare_wrap(i, end, v, j, stop, reflow_grid(a), reflow_grid(b)) ==
    VerifiedWrap,
  )
  assert_true(
    v.compare_wrap(j, stop, u, i, end, reflow_grid(b), reflow_grid(a)) ==
    VerifiedWrap,
  )
  assert_true(u.suggest(i - 1, end, v) is None)
  assert_true(v.suggest(j, j + 3, u) is None)
  assert_true(u.suggest(i, end, map_for(b, repeat=true)) is None)
  let shifted = @citation.SpellingBook::new(["Preface", "Part one", b, "End"]).unwrap()
  let repeated = @citation.SpellingBook::new([a, "Part one", b]).unwrap()
  let scarce = @citation.SpellingBook::new([b], budget=b.length()).unwrap()
  assert_true(u.suggest_page(i, end, shifted) == Some(2))
  assert_true(u.suggest_page(i, end, repeated) is None)
  assert_true(u.suggest_page(i, end, scarce) is None)
  // Exactly one whole-book lookup fits. Reusing the same cached key
  // is fine. A different key or an additional spelling check is not.
  let limited = map_for(a, budget=a.length() + 5)
  assert_true(limited.suggest(i, end, v) == Some((j, stop)))
  assert_true(limited.suggest(i, end - 1, v) is None)
  assert_true(
    limited.compare_wrap(i, end, v, j, stop, reflow_grid(a), reflow_grid(b)) ==
    Unresolved,
  )
  assert_true(
    u.compare_wrap(i, end, v, j + 1, stop, reflow_grid(a), reflow_grid(b)) ==
    Unresolved,
  )
  assert_true(u.compare_wrap(i, end, v, j, stop, [], []) == Unresolved)
}

///|
test "bounded lookups preserve the printed edges of ligatures and supplementary scalars" {
  let a = reflow_text("information")
  let b = a.replace_all(old="session", new="ﬁeld")
  let c = a.replace_all(old="session", new="field")
  let i = run_offset(c, "field")
  let j = run_offset(c, "minutes")
  let u = map_for(c)
  let v = map_for(b)
  assert_true(u.suggest(i, j, v) == Some((i, j)))
  assert_true(u.suggest(i + 1, j, v) is None)
  assert_true(v.suggest(i + 1, j, u) is None)
  let other = map_for("📄" + b)
  assert_true(u.suggest(i, j, other) == Some((i + 2, j + 2)))
  assert_true(u.suggest(-1, j, v) is None)
  assert_true(u.suggest(i, 4000, v) is None)
  assert_true(u.suggest(0, 8, v) is None)
}

///|
test "a candidate is not permission to ignore a change just after the quotation" {
  let a = reflow_text("information")
  let b = reflow_text("infor-\nmation")
  let u = map_for(a)
  let i = run_offset(a, "informationabout")
  let j = run_offset(a, "about")
  let altered = b.replace_all(old="changes must", new="changes must not")
  let v = map_for(altered)
  assert_true(u.suggest(i, j, v) == Some((i, j + 1)))
  assert_true(
    u.break_example(i, j, v, i, j + 1) ==
    Some(("information", "infor-↵mation")),
  )
  assert_true(
    u.compare_wrap(i, j, v, i, j + 1, reflow_grid(a), reflow_grid(altered)) ==
    CheckContext,
  )
  guard u.nearby_change(i, j, v, i, j + 1) is Some((s, t, p, q)) else {
    fail("the editor's inserted negation should be visible")
  }
  assert_true(s == i && p == i)
  assert_true(t > run_offset(a, "mustbe"))
  assert_true(q > run_offset(altered, "mustnotbe"))
  assert_true(u.nearby_change(i, j, map_for(b), i, j + 1) is None)
  assert_true(u.nearby_change(i, j, v, i, j + 2) is None)
  for
    candidate in [
      b.replace_all(old="same ", new="same without "),
      b.replace_all(old="each session", new="eachsession"),
      b.replace_all(old="each session", new="Each session"),
      b.replace_all(old="each session", new="each 2 sessions"),
      b.replace_all(old="infor-\n", new="infor−\n"),
      b.replace_all(old="infor-\n", new="infor-"),
    ] {
    assert_true(u.suggest(i, j, map_for(candidate)) is None)
  }
  let explicit = b + "\nThere is an infor-mation desk here."
  assert_true(
    u.compare_wrap(
      i,
      j,
      map_for(explicit),
      i,
      j + 1,
      reflow_grid(a),
      reflow_grid(explicit),
    ) ==
    Unresolved,
  )
  let shift = reflow_grid(b)
  shift[(i + 6) * 8] += 140.0
  assert_true(
    u.compare_wrap(i, j, map_for(b), i, j + 1, reflow_grid(a), shift) ==
    Unresolved,
  )
}

///|
test "one printed dash becomes a compound immediately outside a partial selection" {
  let left = reflow_text("infor-\nmation")
  let right = reflow_text("infor-mation")
  for term in ["mationabout", "sameinfor"] {
    let a = printed(left, term)
    let b = printed(right, term)
    assert_true(a.adjacent_wrap(b))
    assert_true(b.adjacent_wrap(a))
    assert_false(a.adjacent_wrap(a))
    assert_false(b.adjacent_wrap(b))
  }
  let other = "eachsession"
  assert_false(printed(left, other).adjacent_wrap(printed(right, other)))
}

///|
test "ragged lines require one real column across four consecutive rows" {
  let prefix = "To compare all the written entries from the old report, "
  let a = reflow_text("infor-\nmation").replace_all(
    old="Copies",
    new=prefix + "copies",
  )
  let b = reflow_text("information").replace_all(
    old="Copies",
    new=prefix + "copies",
  )
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "infor-mationabout")
  let j = run_offset(b, "informationabout")
  let end = run_offset(a, "astheoriginal")
  let stop = run_offset(b, "astheoriginal")
  let g = reflow_grid(a)
  let h = reflow_grid(b)
  assert_true(u.compare_wrap(i, end, v, j, stop, g, h) == VerifiedWrap)
  assert_true(v.compare_wrap(j, stop, u, i, end, h, g) == VerifiedWrap)
  for
    (row, col, delta) in [
      ("Thecounty", 0, 16.0),
      ("Tocompare", 1, 3.0),
      ("mationabout", 4, 1.0),
      ("Anychanges", 5, -2.0),
    ] {
    let bad = reflow_grid(a)
    let k = 8 * run_offset(a, row) + col
    bad[k] = bad[k] + delta
    assert_true(u.compare_wrap(i, end, v, j, stop, bad, h) == Unresolved)
  }
}

///|
fn family_example(word : String, proof : String) -> String {
  proof +
  "\n" +
  "All the letters and handwritten records are available to museum visitors.\n" +
  "A county committee provided detailed guidance on cataloguing old maps.\n" +
  "The comparison of the two sheets showed a remarkable " +
  word +
  " in the colour of the ink across most of the page.\n" +
  "Another impression was placed in cold storage near the rural post office.\n" +
  "These documents can only be seen during the advertised opening times.\n" +
  "No other example from this period has yet been given to the museum."
}

///|
fn related_copy(a : String, b : String) -> Bool {
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "twosheets")
  let p = run_offset(b, "twosheets")
  let j = run_offset(a, "acrossmost")
  let q = run_offset(b, "acrossmost")
  u.family_wrap(i, j, v, p, q, reflow_grid(a), reflow_grid(b))
}

///|
test "an intact alternative needs two forms in both editions and extensive matching prose" {
  let lead = "An attempt to improve the catalogue improved the entire collection."
  let old = family_example("improve-\nment", lead)
  let next = family_example("improvement", lead)
  assert_true(related_copy(old, next))
  assert_true(related_copy(next, old))
  assert_false(related_copy(old, old))
  assert_false(related_copy(next, next))
  for
    prefix in [
      "This change improved the location of the display.",
      "We expected the original catalogue to improve over time.",
      "We can improve the entry and share a list of improvedness.",
      "We found no relevant entries in the old register.",
      lead + " One improve-ment remains.",
      lead + " One IMPROVE‑MENT remains.",
    ] {
    let weak = family_example("improve-\nment", prefix)
    assert_false(related_copy(weak, next))
    assert_false(related_copy(next, weak))
  }
  assert_false(
    related_copy(old, next.replace_all(old="provided", new="denied")),
  )
  assert_false(
    related_copy(old, next.replace_all(old="cold storage", new="warm storage")),
  )
  assert_false(related_copy(old, next + "\nOne improve-ment remains."))
  let missing = family_example("improvement", "A title in the library.")
  assert_false(related_copy(old, missing))
  assert_false(related_copy(missing, old))
}

///|
test "a recurring hyphenated compound can keep its original literal edge" {
  let head = "A separate copy of the field-survey register was stored in the office.\n"
  let left = head + reflow_text("field-\nsurvey")
  let right = head + reflow_text("field-survey")
  let term = "surveyabouteachsession"
  let a = printed(left, term)
  let b = printed(right, term)
  let u = @citation.SpellingBook::new([left]).unwrap()
  let v = @citation.SpellingBook::new([right]).unwrap()
  let g = reflow_grid(left)
  let h = reflow_grid(right)
  assert_true(a.adjacent_wrap(b))
  assert_true(a.retained_compound(b, u, v, g, h))
  assert_true(b.retained_compound(a, v, u, h, g))
  assert_false(a.retained_compound(b, u, v, [], h))
  for
    weak in [reflow_text("field-\nsurvey"), left + " A fieldsurvey was filed."] {
    let w = @citation.SpellingBook::new([weak]).unwrap()
    assert_false(
      printed(weak, term).retained_compound(b, w, v, reflow_grid(weak), h),
    )
  }
}
