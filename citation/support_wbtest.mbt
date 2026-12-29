///|
test "a five-sheet printed sequence rejects standalone numeric section labels" {
  assert_true(folio_series(16, "14", "15", "16", "17", "18"))
  assert_false(folio_series(16, "14", "15", "16", "16", "18"))
  assert_false(folio_series(16, "14", "15", "016", "17", "18"))
  assert_false(folio_series(19, "14", "15", "16", "17", "18"))
  assert_false(folio_series(2, "0", "1", "2", "3", "4"))
}

///|
test "support on both sides preserves word boundaries, units and numbers" {
  let x = "The archive stores a separate copy of the signed instrument log for the appointed review period."
  let y = "The selected field contains a catalogue entry describing the instrument and the year of the survey."
  let s = "The marked sentence appears in both editions."
  assert_true(paired_passage(s, s, x, y, x, y))
  assert_false(paired_passage(s, s, x, y, x, y + " for 2 days"))
  assert_false(paired_passage(s, s + "!", x, y, x, y))
  assert_false(paired_passage(s, s, x, x, x, x))
  assert_false(paired_passage(s, s, x, "1 kg", x, "1 kg"))
  assert_false(paired_passage("See also", "See also", x, y, x, y))
}

///|
test "unchanged prefixes need a real abstract with the same title" {
  let title = "Counting nests in the southern estuary"
  let part = "using seasonal field observations"
  let a = "The outer marshes contain three sites with similar names."
  assert_true(
    abstract_record(title, part, title, part, "Abstract", "Abstract", a, a),
  )
  assert_false(
    abstract_record(title, part, title, part, "Abstract", "Appendix", a, a),
  )
  assert_false(
    abstract_record(
      title,
      part,
      title,
      part + " revised",
      "Abstract",
      "Abstract",
      a,
      a,
    ),
  )
  assert_false(
    abstract_record(title, part, title, part, "Summary", "Summary", a, a),
  )
  assert_false(
    abstract_record(
      title,
      part,
      title,
      part,
      "Abstract",
      "Abstract",
      a,
      a + " new",
    ),
  )
}
