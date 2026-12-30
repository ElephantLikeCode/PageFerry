///|
test "a matching reply with more surrounding evidence is cause to inspect both copies" {
  let (_, a) = proof_sheet("Archive")
  let (_, b) = proof_sheet("Revision", changed=true)
  let (_, c) = proof_sheet("Response")
  assert_true(a.competing_copy(b, c))
  assert_false(a.competing_copy(c, b))
  assert_false(a.competing_copy(b, b))
  assert_false(a.competing_copy(c, c))
}

///|
test "a physical line break inside a quote does not imply a different quotation" {
  let head = "The catalogue labels the first series independently from the second. The following reference was entered many years before the sale. "
  let claim = "Only two examples have been found so far."
  let part = "Onlytwoexampleshavebeenfoundsofar."
  let end = " The remaining plates are kept in a different collection where each specimen has an identifying mark and a date in pencil."
  let a = printed(head + claim + end, part)
  let b = printed(
    head + "Only two examples\nhave been found so far. No plates are kept.",
    part,
  )
  let c = printed(
    head + "Only two\nexamples have been found so far." + end,
    part,
  )
  let changed = printed(
    head + "Only two examples have been found so far?" + end,
    "Onlytwoexampleshavebeenfoundsofar?",
  )
  assert_true(a.competing_copy(b, c))
  assert_false(a.competing_copy(c, a))
  assert_false(a.competing_copy(b, changed))
}
