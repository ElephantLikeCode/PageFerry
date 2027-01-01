///|
test "consent is withheld for subtle changes to the quote" {
  let l = "The groups returned at different times. For the full set of readings the operator used a dedicated tray for the "
  let r = " to calibrate the lowest measurement. Procedures were repeated on alternate days and recorded by an independent observer."
  assert_true(
    @bounds.enclosure(l, "second scale", r, l, "second scale", r) is Unchanged,
  )
  assert_true(
    @bounds.enclosure(l, "low-\npressure gauge", r, l, "low-pressure gauge", r)
    is PunctuationSpacing,
  )
  assert_true(
    @bounds.enclosure(l, "volume (sample D )", r, l, "volume (sample D)", r)
    is PunctuationSpacing,
  )
  for
    (u, v) in [
      ("flow of 10 mg", "flow of 10mg"),
      ("point 92", "point 9 2"),
      ("third scale", "third Scale"),
      ("low-\npressure gauge", "lowpressure gauge"),
      ("sample 2,100", "sample 2, 100"),
      ("re-signed", "resigned"),
      ("was stopped", "was not stopped"),
      ("phase B", "phase  B2"),
      ("today", "to day"),
      ("3.5", "3.5"),
      ("source", "sour\u{200b}ce"),
      ("5.3 MHz control", "5.3 mHz control"),
      ("value < 5", "value ≤ 5"),
    ] {
    assert_true(@bounds.enclosure(l, u, r, l, v, r) is Review)
  }
}

///|
test "an unchanged quote cannot cancel changed context" {
  let l = "For the long observational study in this small town the women in the sampled group reported high scores in the "
  let r = " when the circuit was calibrated with a reference value of 15.4 each day. The report was bound the next afternoon."
  let x = "initial assessment"
  assert_true(@bounds.enclosure(l, x, r, l + "other ", x, r) is Review)
  assert_true(
    @bounds.enclosure(
      l, x, r, l, x, " when the circuit was calibrated with a reference value of 75.4 each day. The report was bound the next afternoon.",
    )
    is Review,
  )
  assert_true(@bounds.enclosure(l, x, r, l, x, " not" + r) is Review)
  assert_true(@bounds.enclosure("short", x, r, "short", x, r) is Review)
}
