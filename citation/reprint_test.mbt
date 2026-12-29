///|
/// Deliberately synthetic pages, with the same compact offsets used
/// in the client. A claim can move safely only inside a unique frame.
fn proof_sheet(
  heading : String,
  changed~ : Bool = false,
) -> (String, @citation.Passage) {
  let claim = "The surviving copy has a marginal note in blue ink."
  let page = heading +
    "\nThe committee published a catalogue of prints tracing the development of local theatre." +
    "\nDescriptions of the original plates were compiled from three public archives in Scotland." +
    "\nThe catalogue number identifies the edition and the collection to which a print belongs." +
    "\nA volume that travelled through several cities may include a number of later insertions." +
    "\nEach record identifies the earliest date supported by the documentary evidence." +
    "\n" +
    claim +
    (if changed {
      "\nConservators did not record how it arrived in the library."
    } else {
      "\nConservators recorded how it arrived in the library."
    }) +
    "\nThe record also states whether the binding is contemporary with the printed book." +
    "\nFor corrections please cite both the catalogue and the separate accession number." +
    "\nPhotographs of bindings and inscriptions were supplied by the participating libraries." +
    "\nCertain records were revised after a further inspection of the original drawings." +
    "\n302"
  (
    page.replace_all(old=" ", new="").replace_all(old="\n", new=""),
    printed(page, "Thesurvivingcopyhasamarginalnoteinblueink."),
  )
}

///|
fn check_header(
  h : String,
  k : String,
  i : Int32,
  base~ : Int32 = 302,
  other~ : Int32 = 302,
  repeated~ : Bool = false,
  changed~ : Bool = false,
  pages~ : Int32 = 7,
) -> @citation.EditionProof {
  let (old, a) = proof_sheet(h)
  let (next, b) = proof_sheet(k, changed~)
  let left = @citation.PassageIndex::new([old])
  let right = if repeated {
    @citation.PassageIndex::new([next, next])
  } else {
    @citation.PassageIndex::new([next])
  }
  a.edition_proof(
    b,
    left,
    right,
    0,
    7,
    pages,
    base,
    other,
    h.split("\n").to_array()[i].to_owned(),
    k.split("\n").to_array()[i].to_owned(),
  )
}

///|
test "date interval and copyright are independent from the article title" {
  let title = "Proceedings of the 2025 Conference on Book Conservation, pages 302-308\n"
  let footer = ", 2025 ©2025 Society for the Study of Early Books\nA regional catalogue of books"
  let old = title + "July 27 - August 1" + footer
  let next = title + "July 27-August 1" + footer
  assert_eq(check_header(old, next, 1), DateTypography)
  for
    altered in [
      "July 27-August 2", "July 32-August 1", "July 27-August 0", "July 27+August 1",
      "July 27-August 01x", "June 27-August 1", "July 27-August 1 extra",
    ] {
    assert_eq(check_header(old, title + altered + footer, 1), Unconfirmed)
  }
  assert_eq(
    check_header(old, next.replace_all(old="©2025", new="©2024"), 1),
    Unconfirmed,
  )
  assert_eq(
    check_header(old, next.replace_all(old="catalogue", new="register"), 1),
    Unconfirmed,
  )
  assert_eq(check_header(old, next, 1, other=304), Unconfirmed)
  assert_eq(check_header(old, next, 1, changed=true), Unconfirmed)
  assert_eq(check_header(old, next, 1, repeated=true), Unconfirmed)
}

///|
test "pagination proof belongs to the same edition, extent, body and two footer series" {
  let volume = "Proceedings of the 2025 International Conference on Paper Conservation, pages "
  let subtitle = "\nJuly 27 - August 1, 2025 ©2025 Society for the Study of Early Books\nA regional catalogue of books"
  let old = volume + "302-308" + subtitle
  let next = volume + "102-108" + subtitle
  assert_eq(check_header(old, next, 0, other=102), ShiftedPagination)
  let both = next.replace_all(old=" - ", new="–")
  assert_eq(check_header(old, both, 0, other=102), ShiftedPagination)
  assert_eq(
    check_header(
      old,
      both.replace_all(old="2025 ©", new="2024 ©"),
      0,
      other=102,
    ),
    Unconfirmed,
  )
  assert_eq(
    check_header(
      old,
      both.replace_all(old="regional", new="national"),
      0,
      other=102,
    ),
    Unconfirmed,
  )
  for
    bad in [
      next.replace_all(old="108", new="109"),
      next.replace_all(old="Paper", new="Textile"),
      next.replace_all(old="2025", new="2024"),
      next.replace_all(old="August 1", new="August 2"),
    ] {
    assert_eq(check_header(old, bad, 0, other=102), Unconfirmed)
  }
  assert_eq(check_header(old, next, 0, other=103), Unconfirmed)
  assert_eq(check_header(old, next, 0, other=102, pages=8), Unconfirmed)
  assert_eq(check_header(old, next, 0, other=102, repeated=true), Unconfirmed)
  assert_eq(check_header(old, next, 0, other=102, changed=true), Unconfirmed)
}

///|
test "caption typography preserves case-sensitive quantities, identifiers and table number" {
  let old = "Table 2: Annual Energy Readings in mW"
  let next = "Table 2: Annual energy readings in mW."
  assert_eq(check_header(old, next, 0), CaptionStyle)
  let (_, a) = proof_sheet(old)
  let (_, b) = proof_sheet(next)
  assert_true(a.identical_body(b))
  assert_true(b.identical_body(a))
  for
    bad in [
      "Table 3: Annual energy readings in mW.", "Table 2: Annual energy readings in MW.",
      "Figure 2: Annual energy readings in mW.", "Table 2: Annual energy readings in mV.",
      "Table 2: Annual energy readings in mW².",
    ] {
    let (_, other) = proof_sheet(bad)
    assert_false(a.identical_body(other))
    assert_eq(check_header(old, bad, 0), Unconfirmed)
  }
  let (_, bad) = proof_sheet(next, changed=true)
  assert_false(a.identical_body(bad))
  assert_eq(check_header(old, next, 0, changed=true), Unconfirmed)
  assert_eq(check_header(old, next, 0, repeated=true), Unconfirmed)
  assert_eq(check_header(old, next, 0, other=312), Unconfirmed)
}

///|
test "the heading state machine distinguishes an unresolved comparison from permission" {
  let (_old, a) = proof_sheet(
    "Archives of the North\nLibrary and acquisitions\nDeposits",
  )
  let (_other, b) = proof_sheet(
    "Archives of the North\nLibrary and purchases\nDeposits",
  )
  assert_eq(a.heading_step(b, 0, true, false), NextLine)
  assert_eq(a.heading_step(b, 1, true, false), CompareStamps)
  assert_eq(a.heading_step(b, 1, false, false), Stop)
  assert_eq(a.heading_verdict(b, 1), Conflict)
  assert_eq(a.heading_step(b, -1, true, false), Stop)
  assert_eq(a.heading_step(b, 3, true, false), Stop)
  assert_eq(a.heading_verdict(b, 0), Conflict)
  assert_eq(a.secondary_heading(b, true), None)
}

///|
test "a matching nearby substring cannot cancel a changed label and changed date" {
  let title = "Proceedings of the 2025 Conference on Book Conservation, pages 302-308\n"
  let origin = title +
    "May 2-7, 2025 ©2025 Library Committee\nCatalogue of books"
  let (first, a) = proof_sheet(origin)
  let (second, b) = proof_sheet(
    origin
    .replace_all(old="May", new="June")
    .replace_all(old="books", new="prints"),
  )
  assert_eq(a.secondary_heading(b, true), Some(1))
  assert_eq(a.secondary_heading(b, false), None)
  let (_, c) = proof_sheet(origin.replace_all(old="books", new="prints"))
  assert_eq(a.secondary_heading(c, true), Some(2))
  let x = @citation.PassageIndex::new([first])
  assert_true(a.unique_frame(b, x, @citation.PassageIndex::new([second])))
  assert_false(
    a.unique_frame(b, x, @citation.PassageIndex::new([second, second])),
  )
  assert_false(
    a.unique_frame(b, x, @citation.PassageIndex::new([second], budget=1)),
  )
}
