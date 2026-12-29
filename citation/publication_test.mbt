///|
test "strict conference and workshop publication transitions" {
  let a = "Under review as a conference paper at ICLR 2026"
  let b = "Published as a conference paper at ICLR 2026"
  assert_true(@citation.heading_alert(a, b, 0, 0, 9, 10))
  assert_false(@citation.heading_alert(a, b, 1, 1, 9, 10))
  assert_true(@citation.edition_change(a, b) is Some(Publication))
  assert_true(@citation.edition_change(b, a) is None)
  assert_true(@citation.edition_change(a, a) is None)
  for name in ["ACL 2025", "AI-X1 1999"] {
    let tail = " as a workshop paper at " + name
    assert_true(
      @citation.edition_change("Under review" + tail, "Published" + tail)
      is Some(Publication),
    )
  }
  for
    name in ["iclr 2026", "ICLR 2026.", "X 2023", "ICLR 2100", "ACL 2026 extra"] {
    let tail = " as a workshop paper at " + name
    assert_true(
      @citation.edition_change("Under review" + tail, "Published" + tail)
      is None,
    )
  }
  for
    line in [
      "Published as a conference paper at ICLR 2027", "Published as a conference paper at ICML 2026",
      "Published as a workshop paper at ICLR 2026",
    ] {
    assert_true(@citation.heading_alert(a, line, 0, 0, 5, 5))
    assert_true(@citation.edition_change(a, line) is None)
  }
}

///|
test "Gregorian dates reject ambiguous calendar rollovers and long intervals" {
  let a = "Preprint 28 February 2000"
  let b = "Preprint 29 February 2000"
  assert_true(@citation.edition_change(a, b) is Some(Dateline))
  assert_true(@citation.edition_change(b, a) is None)
  for
    s in [
      "Preprint 29 February 1900", "Preprint 29 February 2001", "Preprint 31 April 2000",
      "Preprint 1 Mar 2000", "Preprint 01 August 2000", "Preprint 0 March 2000",
      "Preprint 29 December 2007", "Preprint 3 March 2000 extra",
    ] {
    assert_true(@citation.edition_change(a, s) is None)
  }
  assert_true(@citation.heading_alert("Preprint 31 April 2000", a, 0, 0, 2, 2))
  assert_true(
    @citation.edition_change(
      "Preprint 1 January 2020", "Preprint 4 January 2025",
    )
    is Some(Dateline),
  )
  assert_true(
    @citation.edition_change(
      "Preprint 1 January 2020", "Preprint 5 January 2025",
    )
    is None,
  )
}

///|
test "page ranges are tied to a volume and an observed physical length" {
  let volume = "Proceedings of the 2026 Annual Meeting, Reading Section, pages "
  let a = volume + "999–1005"
  let b = volume + "1001-1007"
  guard @citation.imprint(a) is Some(range) else { fail("failed to parse") }
  assert_eq(range.volume, volume)
  assert_eq(range.first, 999)
  assert_eq(range.last, 1005)
  assert_true(
    @citation.print_plan(a, b, 0, 0, 7, 8, 220, 221, 60, 61, false)
    is Some(CompareRange(999, 1001)),
  )
  assert_true(
    @citation.print_plan(a, b, 1, 0, 7, 8, 220, 221, 60, 61, true) is None,
  )
  assert_true(
    @citation.print_plan(a, b, 0, 1, 7, 8, 220, 221, 60, 61, false) is None,
  )
  assert_true(
    @citation.print_plan(a, b, 0, 0, 7, 9, 220, 221, 60, 61, false) is None,
  )
  assert_true(
    @citation.print_plan(a, b, 0, 0, 7, 8, 220, 220, 60, 61, false) is None,
  )
  assert_true(
    @citation.print_plan(
      a,
      volume + "200-220",
      0,
      0,
      7,
      7,
      200,
      200,
      60,
      60,
      true,
    )
    is None,
  )
  for
    wrong in [
      "10—17", "03-9", "0-12", "3-7 appendix", "1-10000000", "-4", "1-3-9",
    ] {
    assert_true(@citation.imprint(volume + wrong) is None)
  }
  assert_true(@citation.imprint("Proceedings of the 2026 A, pages 1-7") is None)
  assert_true(
    @citation.imprint("Proceedings of the 2026 Annual Meeting 2, pages 1-7")
    is None,
  )
}

///|
test "publication line plus two title lines and a single abstract" {
  let a = "Preprint 2 April 2025"
  let b = "Preprint 5 May 2025"
  let first = "Counting nests in the southern estuary"
  let second = "using seasonal field observations"
  let intro = "The outer marshes contain three sites with similar names."
  let breaks : FixedArray[Int32] = [0, 18, 51, 80, 88, 224]
  guard @citation.abstract_site(
      a,
      [a, first, second, "Abstract", "Text"],
      breaks,
      210,
      248,
    )
    is Some(l) else {
    fail("old site")
  }
  guard @citation.abstract_site(
      b,
      [b, first, second, "Abstract", "Text"],
      breaks,
      210,
      248,
    )
    is Some(r) else {
    fail("new site")
  }
  assert_eq(l.offset, 88)
  assert_true(
    @citation.verify_abstract(l, r, "A", "A", intro, intro) is Some(Dateline),
  )
  assert_true(@citation.verify_abstract(l, r, "A", "B", intro, intro) is None)
  assert_true(@citation.verify_abstract(l, r, "", "", intro, intro) is None)
  assert_true(
    @citation.verify_abstract(l, r, "A", "A", intro, intro + " revised") is None,
  )
  assert_true(
    @citation.abstract_site(
      a,
      [a, first, second, "Abstract", "Abstract"],
      breaks,
      321,
      361,
    )
    is None,
  )
  assert_true(
    @citation.abstract_site(
      a,
      [a, first, second, "Abstract", "Text"],
      breaks,
      180,
      220,
    )
    is None,
  )
  assert_true(
    @citation.abstract_site(
      a,
      [a, first, second, "Appendix", "Text"],
      breaks,
      280,
      306,
    )
    is None,
  )
  assert_true(
    @citation.abstract_site(
      a,
      [a, first, second, "Abstract", "Text"],
      breaks,
      270,
      3800,
    )
    is None,
  )
}
