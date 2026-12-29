///|
fn printed_fixture(shift : Int32) -> Array[PrintedSection] {
  let entries = []
  for k in 1..<=6 {
    entries.push(PrintedSection::{
      code: "3.\{k}",
      parent: "",
      unit: "3",
      title: "3.\{k} Selection",
      chapter: "",
      page: 0,
      folio: k,
    })
  }
  for k in 1..<=6 {
    entries.push(PrintedSection::{
      code: "3.\{k}",
      parent: "",
      unit: "3",
      title: "3.\{k} Selection",
      chapter: "Chapter 3 Reporting",
      page: shift + k - 1,
      folio: 0,
    })
  }
  entries
}

///|
test "printed offsets are inferred independently, ties fail closed" {
  let l = printed_fixture(2)
  let r = printed_fixture(13)
  assert_eq(printed_sections(l, r), [-1, -1, -1, -1, -1, -1, 6, 7, 8, 9, 10, 11])
  r.push(r[6])
  r.push(r[1])
  let got = printed_sections(l, r)
  assert_eq(got[6], -1)
  assert_eq(got[7], -1)
  assert_eq(got[8], 8)
  r[8] = { ..r[8], title: "3.3 Replaced", }
  assert_eq(printed_sections(l, r), Array::make(12, -1))
}

///|
test "a matching code alone never suffices" {
  let l = printed_fixture(2)
  let r = printed_fixture(13)
  r[0] = { ..r[0], folio: 29, }
  r[7] = { ..r[7], chapter: "Chapter 3 Changes", }
  r[8] = { ..r[8], chapter: "", }
  r[9] = { ..r[9], parent: "3", }
  let got = printed_sections(l, r)
  assert_eq(got, [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, 10, 11])
}

///|
test "duplicate page number systems and isolated chapter excerpts" {
  let l = printed_fixture(1)
  let r = printed_fixture(8)
  for k in 1..<=4 {
    r.push({ ..r[0], code: "3.1.\{k}", parent: "3.1", folio: k, })
    r.push({ ..r[6], code: "3.1.\{k}", parent: "3.1", page: 28 + k, })
  }
  assert_eq(printed_sections(l, r), Array::make(12, -1))
  let q = printed_fixture(4)
  for k in 7..<12 {
    q[k] = { ..q[k], chapter: "Chapter 3 Other", }
  }
  assert_eq(printed_sections(l, q), Array::make(12, -1))
}

///|
test "subheadings need an unchanged chain with an earlier parent" {
  let l = printed_fixture(3)
  let r = printed_fixture(14)
  for a in [l, r] {
    a[5] = { ..a[5], code: "3.3.6", parent: "3.3", }
    a[11] = { ..a[11], code: "3.3.6", parent: "3.3", }
  }
  assert_eq(printed_sections(l, r)[11], 11)
  r[2] = { ..r[2], title: "3.3 Revised", }
  r[8] = { ..r[8], title: "3.3 Revised", }
  assert_eq(printed_sections(l, r)[11], -1)
  for a in [l, r] {
    a[5] = { ..a[5], parent: "3.3.6", }
    a[11] = { ..a[11], parent: "3.3.6", }
  }
  assert_eq(printed_sections(l, r)[11], -1)
}
