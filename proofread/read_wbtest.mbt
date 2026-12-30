///|
test "a folded word is only a reading aid and an edit gets a separate warning" {
  let l = "A second team visited the inlet in late spring. They read every row of the original log twice. "
  let r = " after a night of heavy rain. Two observers completed the survey and agreed on the final count."
  let a = { before: l, selected: "cali-\nbration", after: r, }
  let b = { before: l, selected: "calibration", after: r, }
  let check = fn(x : Neighbourhood, y : Neighbourhood) { compare(x, y).reading }
  assert_true(check(a, b) == Matching)
  assert_true(check(a, a) == Uncertain)
  assert_true(check(a, { ..b, before: "twice. ", }) == Incomplete)
  assert_true(check(a, { ..b, after: " after", }) == Incomplete)
  assert_true(check(a, { ..b, before: l + "not ", }) == Earlier)
  assert_true(check(a, { ..b, selected: "cali-bration", }) == Selection)
  assert_true(check(a, { ..b, selected: "Cali-\nbration", }) == Uncertain)
  assert_true(check(a, { ..b, selected: "Calibration", }) == Selection)
  assert_true(check(a, { ..b, selected: "cali bration", }) == Selection)
  assert_true(
    check(a, { ..b, after: r.replace_all(old="Two", new="2"), }) == Later,
  )
  let edited = compare(a, {
    ..b,
    before: l + "not ",
    after: r.replace_all(old="night", new="week"),
  })
  assert_true(edited.reading == Both)
  assert_true(edited.left.unwrap().1.contains("not"))
  assert_true(edited.right.unwrap().1.contains("week"))
  assert_true(check(a, { ..b, selected: "calibra\u{200d}tion", }) == Uncertain)
  assert_true(check(a, { ..b, before: l + "\u{202e}", }) == Uncertain)
  assert_true(check(a, { ..b, before: l + "\n", }) == Matching)
}

///|
test "compare the word even if the cut is just outside the selected text" {
  let text = "Each complete record was checked before the report went to the editor. The curators kept an "
  let end = " in every set of field notes, on paper and in the published document, before archiving them."
  let a : Neighbourhood = {
    before: text + "inde-\npendent ",
    selected: "record",
    after: end,
  }
  let b : Neighbourhood = {
    before: text + "independent ",
    selected: "record",
    after: end,
  }
  assert_true(compare(a, b).reading == Matching)
  let z = compare(a, { ..b, before: text + "independent", })
  assert_true(z.reading == Earlier)
  let x = compare(a, { ..b, after: end.replace_all(old="paper", new="Paper"), })
  assert_true(x.reading == Later)
  assert_true(
    compare(a, { ..b, after: end + " See the appendices.", }).reading ==
    Matching,
  )
}

///|
test "the far edge is shared even after a deletion" {
  let l = "Some witnesses sailed on the first voyage across the inlet. "
  let q = " notes record individual afternoon "
  let r = " made by the assistant on the high wall of the station before lunch on Tuesday after the rains."
  let a : Neighbourhood = {
    before: l + "For example, the" + q,
    selected: "measure-\nments",
    after: r,
  }
  let b : Neighbourhood = {
    before: l + "The" + q,
    selected: "measurements",
    after: r,
  }
  let side = compare(a, b)
  assert_true(side.reading == Earlier)
  let (one, two) = side.left.unwrap()
  assert_true(one.contains("For example, the"))
  // A prefix at a line ending inside the deleted phrase is not a
  // reason to suppress an observable change to the sentence.
  let cut = compare({ ..a, before: l + "For ex-\nample, the" + q, }, b)
  assert_true(cut.reading == Earlier)
  assert_eq(cut.left.unwrap().0, one)
  assert_true(!one.contains("indivi…"))
  let p = l + "re-\nsign " + q
  assert_true(
    compare({ ..a, before: p, }, { ..b, before: p, }).reading == Uncertain,
  )
  assert_eq(one.replace_all(old="For example, the", new="The"), two)
  let later = compare({ ..a, before: l + q, after: " not" + r, }, {
    ..b,
    before: l + q,
  })
  assert_true(later.reading == Later)
  let (three, four) = later.right.unwrap()
  assert_eq(three.replace_all(old=" not", new=""), four)
  let missing = compare({ ..a, before: "old wording" + q, }, {
    ..b,
    before: "new wording" + q,
  })
  assert_true(missing.reading == Earlier && missing.left is None)
  let dup = "abcdefghijklmno "
  let x = compare({ ..a, before: dup + dup + "g" + q, }, {
    ..b,
    before: dup + dup + "h" + q,
  })
  assert_true(x.reading == Earlier)
  assert_true(nearby(dup + dup, dup + dup, 16, true) is None)
}

///|
test "a prefix can change meaning without changing the apparent letters" {
  let t = "Enough text on both sides to make the matched neighborhood look complete. A final test for "
  for
    word in [
      "re-\nsign", "co-\noperate", "self-\nesteem", "non-\nlinear", "4re-\nsign",
      "anti-\naging", "well-\nknown",
    ] {
    let a : Neighbourhood = { before: t, selected: word, after: t, }
    assert_true(
      compare(a, { ..a, selected: word.replace_all(old="-\n", new=""), }).reading !=
      Matching,
    )
  }
}
