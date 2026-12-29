///|
test "meeting ordinals and printed page spans are parsed independently" {
  for
    n in [
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "32nd", "103rd",
      "114th",
    ] {
    let h = "Proceedings of the " +
      n +
      " Annual Meeting of the Society of Print Historians (Volume 2: Notes), pages 700–713"
    let span = @citation.bound_heading(h).unwrap()
    assert_eq(span.first, 700)
    assert_eq(span.last, 713)
    assert_true(@citation.imprint(h) is None)
  }
  for
    n in [
      "0th", "02nd", "11st", "12nd", "13rd", "24nd", "99thx", "1000th", "-5th",
    ] {
    let h = "Proceedings of the " +
      n +
      " Annual Meeting of the Society of Print Historians, pages 700–713"
    assert_true(@citation.bound_heading(h) is None)
  }
}

///|
fn bound_example(
  left : String,
  right : String,
  changed~ : Bool = false,
  repeat~ : Bool = false,
  last~ : Int32 = 302,
  count~ : Int32 = 12,
) -> Bool {
  let (one, a) = proof_sheet(left)
  let (two, b) = proof_sheet(right, changed~)
  let first = @citation.PassageIndex::new([one])
  let second = @citation.PassageIndex::new(
    if repeat {
      [two, two]
    } else {
      [two]
    },
  )
  a.bound_leaf(b, first, second, 10, count, 302, 302, 302, last, [], [])
}

///|
test "a repeated year needs an unchanged first-page body and two independent folios" {
  let head = "Proceedings of the 32nd Annual Meeting of the Society of Print Historians (Volume 2: Notes), pages 302–"
  let name = "History of an illustrated booklet at the Maritime Museum"
  let source = head +
    "311\nMay 28 - June 2, 2024 ©2024 Print Historians\n" +
    name
  let target = head +
    "313\nMay 28–June 2, 2024, 2024 © 2024 Print Historians\n" +
    name
  assert_true(bound_example(source, target))
  assert_true(
    bound_example(source, target.replace_all(old=", 2024 ©", new=", ©")),
  )
  assert_false(bound_example(source, target, changed=true))
  assert_false(bound_example(source, target, repeat=true))
  assert_false(bound_example(source, target, last=303))
  assert_false(bound_example(source, target, count=11))
  assert_false(bound_example(source, target, count=9))
  for
    (a, b) in [
      ("32nd", "32rd"),
      ("32nd", "33rd"),
      ("Volume 2", "Volume 3"),
      ("313", "314"),
      ("May 28", "May 29"),
      ("June 2", "June 3"),
      ("2024, 2024", "2024, 2025"),
      ("2024, 2024", "2024, 2024, 2024"),
      ("© 2024", "© 2023"),
      ("© 2024 Print", "© 2024 Paper"),
      ("booklet", "edition"),
    ] {
    assert_false(bound_example(source, target.replace_all(old=a, new=b)))
  }
}

///|
test "a correctly formatted but unrelated copyright year cannot establish a volume" {
  let head = "Proceedings of the 2025 Symposium on Coastal Maps, pages 302-"
  let date = "\nFebruary 28–March 1, 2024 ©2024 Cartography Society\nNotes on the first port map"
  assert_false(bound_example(head + "311" + date, head + "313" + date))
  let corrected = date.replace_all(old="2024", new="2025")
  assert_true(bound_example(head + "311" + corrected, head + "313" + corrected))
  let leap = corrected.replace_all(old="February 28", new="February 29")
  assert_false(bound_example(head + "311" + leap, head + "313" + leap))
}
