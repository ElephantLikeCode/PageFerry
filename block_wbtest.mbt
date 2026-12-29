///|
test "wrapping a paragraph reclassifies a previous line without replacing it" {
  let lead = "thearchivetransferinstructionsapplytoreadersworkinginthewesternwingofthepubliclibrary."
  let line = "mondaymorningreadersshouldfirstcheckinwiththerecordsdepartmentandcollecta"
  let after = "labelbeforeselectingthecorrectcabinetandrecordingtheconditionoftheoriginals."
  let end = "putthematerialsbackandhandinthereturnslipbeforeleaving."
  let a = book(["recordoffice", lead, line, "Q" + after, end])
  let b = book([
    "recordoffice",
    lead,
    "mondaymorningreadersshouldfirstcheckin",
    "withtherecordsdepartmentandcollectaQ" + after,
    end,
  ])
  let x : Span = {
    page: 0,
    start: 12 + lead.length() + line.length(),
    end: 13 + lead.length() + line.length(),
  }
  assert_eq(a.quote(x), "Q")
  assert_eq(b.quote(x), "Q")
  assert_true(preserved_block(a, x, b, x, ["scope", "many", "short"]))
  for flag in ["surrounding", "tie", "claimed", "reused", "revision", "weak"] {
    assert_false(preserved_block(a, x, b, x, [flag, "short"]))
  }
  let duplicate : Book = { pages: [b.pages[0], b.pages[0]], }
  assert_false(preserved_block(a, x, duplicate, x, ["many"]))
  let new = book(["recordoffice", lead, line, "R" + after, end])
  assert_false(preserved_block(a, x, new, x, ["many"]))
}

///|
test "long standing instructions still belong to a named team" {
  let line = "beforeopeningthefilereadallinstructionsandcollecttheuniqueregistrationcodefromthereceptionstaff"
  let after = "donotphotocopyorremovetheoriginalswithoutpriorpermissionfromyourteamleaderbeforeleaving"
  let a = book(["salesteam", line, "K" + after])
  let b = book(["auditteam", line, "K" + after])
  let x : Span = { page: 0, start: 9 + line.length(), end: 10 + line.length(), }
  assert_false(preserved_block(a, x, b, x, ["many", "short"]))
}
