///|
test "disjoint, bilateral quote evidence always needs the PDF check" {
  let start = "visitorsfrommainhallshouldsendallcompletedpackagestothereceptiondesk."
  let follow = "pleasechecktheconditionoftheparcelbeforereturningtheenvelopetoitsowner."
  let first = book(["northwing", start, "P" + follow, "done"])
  let s : Span = {
    page: 0,
    start: 9 + start.length(),
    end: 10 + start.length(),
  }
  assert_eq(first.quote(s), "P")
  assert_eq(
    paired_neighborhood(first, s, first, s, ["short"]),
    Some("context_pair"),
  )
  let changed = book(["southwing", start, "P" + follow, "done"])
  assert_eq(
    paired_neighborhood(first, s, changed, s, ["scope", "short"]),
    Some("contents_pair"),
  )
  let dup : Book = { pages: [first.pages[0], first.pages[0]], }
  assert_eq(paired_neighborhood(first, s, dup, s, ["short"]), None)
  let twin = book(["northwing", start, "P" + follow, "northwing", start])
  assert_eq(paired_neighborhood(first, s, twin, s, ["short"]), None)
  let wrong = book(["northwing", start, "Q" + follow, "done"])
  assert_eq(paired_neighborhood(first, s, wrong, s, ["short"]), None)
  for
    key in [
      "tie", "revision", "removed", "typography", "conflict", "claimed", "collision",
      "geometry", "surrounding", "outside", "unmapped",
    ] {
    assert_eq(paired_neighborhood(first, s, first, s, [key, "short"]), None)
  }
}
