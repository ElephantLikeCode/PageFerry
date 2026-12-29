///|
test "a retained quote is not a placement when neither neighbour survived" {
  let mark = "apublishedstatementabouttheproposedmonitoringperiod"
  let prefix = "theoriginalreportwasfinished."
  let suffix = ".theupdatedproposalwaspending"
  let book = fn(t : String) -> Book { { pages: [{ text: t, lines: [0], }], } }
  let span = fn(i : Int32) -> Span {
    { page: 0, start: i, end: i + mark.length(), }
  }
  let a = book(prefix + mark + suffix)
  let x = span(prefix.length())
  let b = book("anotherunrelatedreport." + mark + ".thesedetailsaredifferent")
  let y = span("anotherunrelatedreport.".length())
  assert_true(island_quote(a, x, b, y))
  let kept = book(prefix + mark + ".therevisedreportisprinted")
  assert_false(island_quote(a, x, kept, x))
  let leading = book(mark + suffix)
  assert_false(island_quote(leading, span(0), b, y))
}

///|
test "two independent flanks cannot endorse a copied page, changed label or change of obligation" {
  let l = "observationsoftheriverwerecollectedthroughoutthesummer.bytheautumnwehadcollectedmanysamples.themissingdataarelistedhere."
  let m = "thefinalrecorddescribesthevolumeofwaterpassingthispoint."
  let r = "theequipmentwasremovedattheendofnovember.thenextobservationwillbeinthefollowingseason."
  let p : Page = { text: l + m + r, lines: [0, l.length()], }
  let a : Book = { pages: [p], }
  let x : Span = { page: 0, start: l.length(), end: l.length() + m.length(), }
  let flags = ["scope"]
  assert_true(reading_pair(a, x, a, x, flags))
  assert_false(reading_pair(a, x, { pages: [p, p], }, x, flags))
  assert_false(reading_pair(a, x, a, x, ["scope", "revision"]))
  assert_false(reading_pair(a, x, a, x, ["tie"]))
  let t : Page = { text: l + "not" + m + r, lines: [0, l.length()], }
  assert_false(
    reading_pair(
      a,
      x,
      { pages: [t], },
      { page: 0, start: x.start + 3, end: x.end + 3, },
      flags,
    ),
  )
}
