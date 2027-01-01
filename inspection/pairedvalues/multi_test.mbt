///|
test "bind only a missing measurement with unique parallel slots" {
  let frame = "Measured rates in the two districts were # and # respectively."
  assert_eq(
    @pairedvalues.reference(
      "26%", "26%|74%", "35%|65%", "RR", "RR", frame, frame,
    ),
    Some(0),
  )
  assert_eq(
    @pairedvalues.reference(
      "74%", "26%|74%", "35%|65%", "LR", "LR", frame, frame,
    ),
    Some(1),
  )
  for
    (a, b) in [
      ("26%|74%", "74%|26%"),
      ("26%|26%", "20%|21%"),
      ("26%|74%", "35%|35%"),
      ("26%|74%", "36s|75%"),
      ("26%|74%", "35%|74%"),
      ("26%|74%", "35%|26%"),
      ("26%|74%", "35%"),
    ] {
    assert_eq(
      @pairedvalues.reference("26%", a, b, "RR", "RR", frame, frame),
      None,
    )
  }
  assert_eq(
    @pairedvalues.reference(
      "26%",
      "26%|74%",
      "35%|65%",
      "RR",
      "RR",
      frame,
      frame + " But now.",
    ),
    None,
  )
  assert_eq(
    @pairedvalues.reference(
      "26%", "26%|74%", "35%|65%", "LR", "RR", frame, frame,
    ),
    None,
  )
  assert_eq(
    @pairedvalues.reference(
      "26%|74%", "26%|74%", "35%|65%", "LR", "LR", frame, frame,
    ),
    None,
  )
}
