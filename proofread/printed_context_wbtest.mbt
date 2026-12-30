///|
test "keep a printed hyphen and show the agreed passage, in either direction" {
  let left = "The librarians who oversee the main branch have written to confirm the date of the "
  let right = " of this reading room in the fully restored building on the north side of the square."
  let a : Neighbourhood = {
    before: left,
    selected: "re-opening",
    after: right,
  }
  let b : Neighbourhood = {
    before: left + "\n",
    selected: "re-\nopening",
    after: right,
  }
  let hit = printed_context(a, b).unwrap()
  assert_eq(hit.selected, "re-opening")
  assert_eq(hit.before, left[left.length() - 72:].to_owned())
  assert_eq(hit.after, right[:72].to_owned())
  assert_eq(printed_context(b, a).unwrap().selected, hit.selected)
  assert_true(printed_context(a, a) is None)
  assert_true(printed_context(a, { ..b, selected: "reopening", }) is None)
  assert_true(printed_context(a, { ..b, before: left + "not ", }) is None)
  assert_true(printed_context(a, { ..b, after: " only" + right, }) is None)
}

///|
test "no short margins, truncated tokens or a second word split" {
  let left = "The applicant checked the records held in the office before sending out the "
  let right = " schedule to all members of the school committee for another round of comments."
  fn valid(before : String, after : String) -> Bool {
    let a : Neighbourhood = { before, selected: "post-war", after, }
    printed_context(a, { ..a, selected: "post-\nwar", }) is Some(_)
  }
  assert_true(valid(left, right))
  assert_false(valid("the ", right))
  assert_false(valid(left, "."))
  for
    s in [
      "pre", "9", "é", "x-", "‐", "\u{200c}", "co-\nworker ", "long-\nstanding ",
    ] {
    assert_false(valid(left + s, right))
  }
  for s in ["s", "9", "-time", "s.", "\u{0301}", " un-\nseen", " co-\nworker"] {
    assert_false(valid(left, s + right))
  }
}

///|
test "a single edited digit at the edge of either window must be noticed" {
  let letters = "abcdefghijklmnopqrstuvwx"
  let lhs = letters + letters + letters[:23].to_owned() + " "
  let rhs = " " + letters + letters + letters[:23].to_owned()
  let a : Neighbourhood = { before: lhs, selected: "two‐way", after: rhs, }
  let b = { ..a, selected: "two‐\nway", }
  assert_true(printed_context(a, b) is Some(_))
  assert_true(
    printed_context(a, { ..b, before: "1" + lhs[1:].to_owned(), }) is None,
  )
  assert_true(
    printed_context(a, { ..b, after: rhs[:71].to_owned() + "2", }) is None,
  )
  assert_true(printed_context(a, { ..b, before: lhs[1:].to_owned(), }) is None)
  assert_true(printed_context(a, { ..b, after: rhs[:71].to_owned(), }) is None)
}
