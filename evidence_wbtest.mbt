///|
fn folio_book(num : String, wrap : Bool) -> Book {
  let title = "stationblackbirdmidnight"
  let l = "collecttheprocedurecardfromtheboxatthesideentrance."
  let s = "readthelabel"
  let k = "id"
  let z = "andstoretheoriginalticketbeforestartingwork."
  let rows = [title, l]
  if wrap {
    rows.push(s)
    rows.push(k + z)
  } else {
    rows.push(s + k + z)
  }
  rows.push("theholdermustreturnalloftheseitemsbeforeleaving.")
  rows.push("logthedetailsofthehandoveronthebackofthecard.")
  rows.push("instructionsareavailableattheworkshopofficetoday.")
  rows.push(num)
  {
    pages: [
      book(rows).pages[0],
      book(["i", "b", "c", "d", "e", "2"]).pages[0],
      book(["ii", "b", "c", "d", "e", "3"]).pages[0],
      book(["iii", "b", "c", "d", "e", "4"]).pages[0],
    ],
  }
}

///|
test "only a distant final digit row may vary under the page evidence rule" {
  let a = folio_book("12", false)
  let p = a.pages[0]
  let j = p.lines[2] + 12
  let x : Span = { page: 0, start: j, end: j + 2, }
  let b = folio_book("25", false)
  assert_eq(a.quote(x), "id")
  assert_true(page_body(a, x, b, x) == Some("folio"))
  assert_true(page_body(a, x, folio_book("25days", false), x) is None)
  let alone : Book = { pages: [p], }
  assert_true(page_body(alone, x, b, x) is None)
  let twin : Book = {
    pages: [
      b.pages[0],
      folio_book("16", false).pages[0],
      b.pages[1],
      b.pages[2],
      b.pages[3],
    ],
  }
  assert_true(page_body(a, x, twin, x) is None)
  let u = p.lines[5] + 4
  let near : Span = { page: 0, start: u, end: u + 2, }
  assert_true(page_body(a, near, b, near) is None)
  assert_true(page_body(a, x, folio_book("12", true), x) == Some("reflow"))
  assert_true(
    page_body(a, x, b, { ..x, start: x.start + 1, end: x.end + 1, }) is None,
  )
}

///|
test "a uniquely titled window must have unique matching context in each edition" {
  let a = folio_book("12", false)
  let p = a.pages[0]
  let j = p.lines[2] + 12
  let x : Span = { page: 0, start: j, end: j + 2, }
  let b : Book = { pages: [a.pages[3], p], }
  assert_true(titled_window(a, x, b) == Some({ ..x, page: 1, }))
  let twin : Book = { pages: [p, p], }
  assert_true(titled_window(a, x, twin) is None)
  assert_true(titled_window(twin, x, b) is None)
  let new_name = { ..p, text: "south" + cut(p.text, 5, p.text.length()), }
  let other : Book = { pages: [new_name], }
  assert_true(titled_window(a, x, other) is None)
}

///|
fn outline_book(
  num : String,
  title : String,
  intro : String,
  endpage : String,
) -> Book {
  let entry = num + title + ".............." + endpage
  let toc = book([
    "contentstable", "1.3applyingforcards..........14", entry, "1.6howtocloseanaccount.............45",
  ])
  let chapter = book([
    num + title,
    intro,
    "readthedescriptioncarefullybeforeusingthepass.",
    "keepallofthestubsuntilyourseasonisoverandthenbringthemtoourdesk.",
  ])
  { pages: [toc.pages[0], chapter.pages[0]], }
}

///|
test "a numbered heading needs a real index and a stable opening" {
  let a = outline_book(
    "1.4", "losttickets", "ifyouloseyourticketpleasecometothecounter.", "20",
  )
  let b = outline_book(
    "1.5", "losttickets", "ifyouloseyourticketpleasecometothecounter.", "24",
  )
  let x : Span = { page: 1, start: 3, end: 14, }
  assert_true(outline_evidence(a, x, b, x) == Some("heading"))
  let plain : Book = { pages: [a.pages[1]], }
  assert_true(outline_evidence(plain, { ..x, page: 0, }, b, x) is None)
  let edited = outline_book(
    "1.5", "losttickets", "donotvisitthecounterunlessweaskyouto.", "24",
  )
  assert_true(outline_evidence(a, x, edited, x) is None)
  let includes_number = { ..x, start: 1, }
  assert_true(outline_evidence(a, includes_number, b, includes_number) is None)
  assert_true(!section_prefix("3."))
  assert_true(!section_prefix("2026.01"))
  assert_true(!section_prefix("fee25.3"))
  assert_true(!section_prefix("3..2"))
}

///|
test "a contents page cannot certify a price table or a marked page number" {
  let a = outline_book("1.4", "losttickets", "visitourdesk.", "30")
  let b = outline_book("1.4", "losttickets", "visitourdesk.", "31")
  let start = a.pages[0].lines[2]
  let x : Span = { page: 0, start: start + 3, end: start + 14, }
  assert_true(outline_evidence(a, x, b, x) == Some("index_entry"))
  let end = a.pages[0].lines[3]
  let marked = { ..x, end: end - 1, }
  assert_true(outline_evidence(a, marked, b, marked) is None)
  let table : Book = { pages: [a.pages[0]], }
  assert_true(outline_evidence(table, x, b, x) is None)
  assert_eq(entry_label("books......30days"), "")
}
