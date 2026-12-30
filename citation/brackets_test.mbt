///|
test "a long citation with a missing sentence gap can be suggested in both directions" {
  let intro = "When discussing the following example with the readers, the editor notes that "
  let quote = "the team made all the recorded obser-\nvations during the night.The resulting measurements show the seasonal pattern"
  let tail = " and the white marks above the table indicate a discontinuity."
  let a = intro + quote + tail
  let b = a.replace_all(old="-\n", new="").replace_all(old=".The", new=". The")
  let u = map_for(a)
  let v = map_for(b)
  let i = run_offset(a, "theteam")
  let k = run_offset(a, "andthewhite")
  let j = run_offset(b, "theteam")
  let l = run_offset(b, "andthewhite")
  assert_true(
    u.bracket_page(i, k, @citation.SpellingBook::new([b]).unwrap()) == Some(0),
  )
  assert_true(u.bracket_range(i, k, v) == Some((j, l)))
  assert_true(v.bracket_range(j, l, u) == Some((i, k)))
  assert_true(u.bracket_range(i, k, map_for(b, repeat=true)) == None)
  assert_true(u.bracket_range(i, k, map_for(b, budget=1_000)) == Some((j, l)))
  for
    text in [
      b.replace_all(old="seasonal", new="regional"),
      b.replace_all(old="recorded", new="unrecorded"),
      b.replace_all(old="night. The", new="night; The"),
      b.replace_all(old="night. The", new="night.T he"),
      b.replace_all(old="measurements", new="measure ments"),
      b.replace_all(old="white", new="black"),
    ] {
    assert_true(u.bracket_range(i, k, map_for(text)) == None)
  }
}

///|
test "quote direction is a reader clue but a changed measurement is not a punctuation variant" {
  let a = "In the records of the first activity we see a discussion in detail about " +
    "the design of a tool for large samples of water. ”He writes about the back-\nground of the experiment " +
    "and the result of his visit during winter."
  let b = a.replace_all(old="-\n", new="").replace_all(old="”", new="“")
  let i = run_offset(a, "thedesign")
  let k = run_offset(a, "andtheresult")
  let u = map_for(a)
  let v = map_for(b)
  assert_true(u.bracket_range(i, k, v) == Some((i, k - 1)))
  assert_true(
    u.bracket_range(i, k, map_for(b.replace_all(old="“", new="−"))) == None,
  )
  assert_true(
    u.bracket_range(i, k, map_for(b.replace_all(old="water", new="salt"))) ==
    None,
  )
}

///|
test "repeated halves of a quote require a unique full frame in both documents" {
  let a = "After the meeting the editor made the following observation. "
  let prefix = "The analyst recommended that the "
  let first = "ship should return to the harbour"
  let second = "as soon as the storm has settled"
  let tail = " and noted that damage to the chart needed repair."
  let first_use = prefix + first + " immediately " + second + tail + "\n"
  let base = a + first_use + prefix
  let x = base + first + ". ”The depart-\nure is planned " + second + tail
  let y = x.replace_all(old="”", new="“").replace_all(old="-\n", new="")
  let u = map_for(x)
  let v = map_for(y)
  let i = run_offset(x, "harbour.”") - "shipshouldreturntothe".length()
  let end = run_offset(x, "plannedassoonas") +
    "plannedassoonasthestormhassettled".length()
  assert_true(u.bracket_range(i, end, v) == None)
  assert_true(
    u.curly_page(i, end, @citation.SpellingBook::new([y]).unwrap()) == Some(0),
  )
  assert_true(u.curly_range(i, end, v) == Some((i, end - 1)))
  assert_true(v.curly_range(i, end - 1, u) == Some((i, end)))
  assert_true(u.curly_range(i, end, map_for(y, repeat=true)) == None)
  assert_true(
    u.curly_range(i, end, map_for(y.replace_all(old="planned", new="delayed"))) ==
    None,
  )
}

///|
test "the printed display and its number must identify a unique location" {
  let frame = "This text precedes the displayed result and spells out in detail a method of measuring relative resistance.\n"
  let a = frame +
    "R(x) = x + 4\n(12)\nThis method has many applications in the laboratory, and some of its variations are presented below."
  let b = a.replace_all(old="method of", new="method\nof")
  let u = map_for(a)
  let i = run_offset(a, "R(x)")
  assert_true(u.display_frame(i, i + 4, map_for(b), i, i + 4))
  assert_false(u.display_frame(i, i + 4, map_for(b, repeat=true), i, i + 4))
  for
    text in [
      b.replace_all(old="(12)", new="(A.2)"),
      b.replace_all(old="+", new="−"),
      b.replace_all(old="4", new="5"),
    ] {
    assert_false(u.display_frame(i, i + 4, map_for(text), i, i + 4))
  }
}
