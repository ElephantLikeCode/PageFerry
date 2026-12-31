///|
test "a newer dateline cannot disguise an invalid or reversed calendar date" {
  for
    d in [
      "Draft version February 29, 2023", "Draft version February 0, 2024", "Draft version September 31, 2024",
      "February 29, 2024", "Draft version February 29, 2024 + Appendix", "Draft version May 01, 2024",
    ] {
    assert_eq(draft_day(d), None)
  }
  assert_true(
    draft_day("Draft version February 29, 2024") ==
    preprint_day("Preprint 29 February 2024"),
  )
  assert_true(draft_day("Draft version February 29, 2024") is Some(_))
}

///|
fn manuscript_fixture(
  day : String,
  title~ : String = "The archive and its surviving architectural records",
  revision~ : String = "original survey",
) -> (Passage, PassageIndex) {
  let (_, s) = run_fixture(8)
  let source = "Draft version " +
    day +
    "\nA study of the urban archive and its collections.\n" +
    title +
    "\nThe team at the Museum of Architecture\nABSTRACT\n" +
    s.page.raw[2:].to_owned().replace_all(old="original survey", new=revision)
  let starts = []
  let lines = []
  let body = StringBuilder()
  let mut k = 0
  let mut fresh = true
  for c in source {
    if c == '\n' {
      fresh = true
    } else if c != ' ' {
      if fresh {
        lines.push(starts.length())
        fresh = false
      }
      starts.push(k)
      body.write_char(c)
    }
    k += 1
  }
  starts.push(k)
  let text = body.to_string()
  let page = PrintedPage::from_layout(
    text,
    source,
    FixedArray::makei(starts.length(), i => starts[i]),
    FixedArray::makei(lines.length(), i => lines[i]),
  ).unwrap()
  let i = text.find("Thedrawingshowstheexactposition").unwrap()
  (page.passage(i, i + 29).unwrap(), PassageIndex::new([text]))
}

///|
test "draft date proof requires the entire title and matching prose" {
  let d = "March 1, 2024"
  let (a, old) = manuscript_fixture("February 29, 2024")
  let (b, next) = manuscript_fixture(d)
  assert_true(a.draft_front(b, "a", "a", old, next))
  assert_false(b.draft_front(a, "a", "a", next, old))
  assert_false(a.draft_front(b, "a", "b", old, next))
  assert_false(a.draft_front(b, "", "", old, next))
  assert_false(
    a.draft_front(
      b,
      "a",
      "a",
      old,
      PassageIndex::new([b.page.text, b.page.text]),
    ),
  )
  for
    altered in [
      manuscript_fixture(
        d,
        title="An entirely different paper with a similar paragraph",
      ),
      manuscript_fixture(d, revision="revised survey"),
      manuscript_fixture("May 14, 2030"),
    ] {
    assert_false(a.draft_front(altered.0, "a", "a", old, altered.1))
  }
}

///|
test "numbered prose needs matching manuscript, margins and unique flanks" {
  let (left, a) = run_fixture(8, opposite=true)
  let (right, b) = run_fixture(9, opposite=true)
  let l = PassageIndex::new([a.page.text])
  let r = PassageIndex::new([b.page.text])
  assert_true(a.numbered_body(b, 8, 9, "same", "same", left, right, l, r))
  assert_true(b.numbered_body(a, 9, 8, "same", "same", right, left, r, l))
  assert_false(a.numbered_body(b, 8, 9, "other", "same", left, right, l, r))
  assert_false(a.numbered_body(b, 8, 9, "", "", left, right, l, r))
  assert_false(a.numbered_body(b, 8, 10, "same", "same", left, right, l, r))
  assert_false(
    a.numbered_body(
      b,
      8,
      9,
      "same",
      "same",
      left,
      right,
      l,
      PassageIndex::new([b.page.text, b.page.text]),
    ),
  )
  let (missing, other) = run_fixture(
    9,
    opposite=true,
    title="New review series",
  )
  assert_false(
    a.numbered_body(
      other,
      8,
      9,
      "same",
      "same",
      left,
      missing,
      l,
      PassageIndex::new([other.page.text]),
    ),
  )
  let (changed, z) = run_fixture(9, opposite=true, words="south window")
  assert_false(
    a.numbered_body(
      z,
      8,
      9,
      "same",
      "same",
      left,
      changed,
      l,
      PassageIndex::new([z.page.text]),
    ),
  )
}
