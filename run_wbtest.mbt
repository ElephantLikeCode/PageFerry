///|
test "an intact but uneven pair of flanks protects a short citation" {
  let l = "shelteredpartoftheharbour."
  let r = "leavesthewesternquayatsunsetafterthelastferryhasdocked."
  let a = book(["before." + l + "B" + r + "unrelatedwords"])
  let b = book(["reviewed." + l + "B" + r + "anewlastline"])
  let x : Span = { page: 0, start: 7 + l.length(), end: 8 + l.length(), }
  let y : Span = { page: 0, start: 9 + l.length(), end: 10 + l.length(), }
  assert_true(context_run(a, x, b, y, ["short"]))
  for
    f in [
      "scope", "tie", "weak", "revision", "outside", "claimed", "surrounding",
    ] {
    assert_false(context_run(a, x, b, y, ["short", f]))
  }
  let twin : Book = { pages: [b.pages[0], b.pages[0]], }
  assert_false(context_run(a, x, twin, y, ["short"]))
  let altered = book(["reviewed." + l + "B" + "never" + r])
  assert_false(context_run(a, x, altered, y, ["short"]))
}

///|
test "a new heading over the same string and a changed unit stay reviewable" {
  let l = "afterreceiptoftheoriginalapplicationoftheowner"
  let r = "weekswithoutnoticebeforetheofficerwillcontacttheregisteredapplicant."
  let a = book(["adults:", l + "7" + r])
  let b = book(["infants:", l + "7" + r])
  let c = book(["adults:", l + "7" + "months" + r])
  let x = a.occurrences("7", 1)[0]
  assert_false(context_run(a, x, b, b.occurrences("7", 1)[0], ["short"]))
  assert_false(context_run(a, x, c, c.occurrences("7", 1)[0], ["short"]))
}
