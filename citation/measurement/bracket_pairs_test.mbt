///|
test "keep all alternatives including a later copy of the old numbers" {
  let values = @measurement.printed_pairs([
    " were taken from [0, 4] bins in May.", " were taken from [15,24] bins in May.",
    " were taken from  [0,\n4] bins in June.", " were taken from [25, 34] bins in June.",
  ]).unwrap()
  assert_eq(values, ["[0, 4]", "[15, 24]", "[0, 4]", "[25, 34]"])
  let signed = @measurement.printed_pairs([
    " within the same [−1.20, +3.4] minutes.", " within the same [1.2, +3.4] minutes.",
    " within the same [-1.21, +3.5] minutes.",
  ]).unwrap()
  assert_eq(signed[0], "[−1.20, +3.4]")
}

///|
test "a pair is a transcription with a local context, not a parsed interval" {
  let a = " records from [0, 4] minutes."
  let b = " records from [0, 6] minutes."
  assert_eq(@measurement.printed_pairs([a, b]), None)
  assert_eq(@measurement.printed_pairs([a, a, a]), None)
  for
    t in [
      " records for [0, 4] minutes.", " records from [0, 4] hours.", " records from [0, 4] min.",
      " records from [0, 4].", " records from [.2, 4] minutes.", " records from [0, 4.2.1] minutes.",
      " records from [10,20,30] minutes.", " records from [10,20]minutes.", " records from [0, 4] minutes and [6, 7] minutes.",
      " records from [0, 4] minutes\u{2066}.", " records from [0, 4] minutes2", " records from [0.3e4, 4] minutes.",
      " records from [0, 4) minutes.", " records from [- 1, 4] minutes.", " records from [0, 4] min/step.",
      " records from [0; 4] minutes.", " records from [0, 4] m/s.", " records from [01234567890, 4] minutes.",
    ] {
    assert_eq(@measurement.printed_pairs([a, b, t]), None)
  }
}
