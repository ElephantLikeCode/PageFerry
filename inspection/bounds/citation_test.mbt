///|
test "a single changed measurement mentioned in a note" {
  assert_true(
    @bounds.citation("12.3mm", "12.3mm", "14mm", "R", "R") is Compare(0, 0),
  )
  assert_true(
    @bounds.citation("16%|3.2mm", "45s|3.2mm", "45s|5.2mm", "LR", "LR")
    is Compare(1, 1),
  )
  assert_true(
    @bounds.citation("-11.3℃", "-11.3℃", "11.3℃", "Q", "Q")
    is Compare(0, 0),
  )
  assert_true(
    @bounds.citation("<5mg", "<5mg", ">5mg", "L", "L") is Compare(0, 0),
  )
  assert_true(
    @bounds.citation("3.5毫米", "3.5毫米", "5.3厘米", "Q", "Q")
    is Compare(0, 0),
  )
}

///|
test "no substring joins and no guesses about ambiguous references" {
  for note in ["", "14mm", "4m", "4ms", "4", "4MM", "14 mm", "4kg", "<4mm"] {
    assert_true(@bounds.citation(note, "4mm", "11mm", "L", "L") is NoLink)
  }
  for
    (old, fresh) in [
      ("5mm|5mm", "8mm|5mm"),
      ("5mm|6mm", "6mm|5mm"),
      ("5mm|8mm", "7mm|9mm"),
      ("5mm", "8mm|9mm"),
      ("7mm|5mm", "7mm|7mm"),
    ] {
    assert_true(@bounds.citation("5mm", old, fresh, "LL", "LL") is Ambiguous)
  }
  assert_true(@bounds.citation("5mm", "5mm", "5mm", "L", "L") is NoLink)
  assert_true(@bounds.citation("5mm|5mm", "5mm", "9mm", "L", "L") is Ambiguous)
  assert_true(@bounds.citation("5mm|9mm", "5mm", "9mm", "L", "L") is Ambiguous)
  assert_true(@bounds.citation("5mm", "5mm", "9mm", "L", "R") is Ambiguous)
  assert_true(@bounds.citation("5mm", "5mm", "9mm", "x", "x") is Ambiguous)
  assert_true(@bounds.citation("5mm", "", "9mm", "L", "L") is NoLink)
}
