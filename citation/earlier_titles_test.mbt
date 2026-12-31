///|
fn plate_page(text : String) -> @citation.PrintedPage {
  let starts = [0]
  let offsets = []
  let key = StringBuilder()
  for i in 0..<text.length() {
    if text[i] == '\n' {
      starts.push(offsets.length())
    } else if text[i] != ' ' {
      offsets.push(i)
      key.write_string(text[i:i + 1].to_owned())
    }
  }
  offsets.push(text.length())
  @citation.PrintedPage::from_layout(
    key.to_string(),
    text,
    FixedArray::makei(offsets.length(), i => offsets[i]),
    FixedArray::makei(starts.length(), i => starts[i]),
  ).unwrap()
}

///|
fn title_grid(text : String) -> FixedArray[Double] {
  let grid = reflow_grid(text)
  let mut offset = 0
  let mut top = 700.0
  for line in text.split("\n") {
    let s = line.to_owned()
    let size = if s.has_prefix("Chapter") {
      20.0
    } else if s.has_prefix("Part") || s == "in storage" {
      14.0
    } else {
      10.0
    }
    for c in line {
      if c == ' ' {
        continue
      }
      grid[offset + 1] = top
      grid[offset + 3] = top
      grid[offset + 5] = size
      offset += 8
    }
    top -= if size == 20.0 { 37.0 } else { 17.0 }
  }
  grid
}

///|
fn plate_titles(n : Int32, raw : String) -> @citation.TitleSheet? {
  plate_page(raw).title_sheet(10.0, title_grid(raw), n, 4, false)
}

///|
test "follow the heading across sheets and refuse a changed or missing parent" {
  let title = "Part II. Plates in storage"
  let current = plate_titles(3, title + "\nThe albums are kept here.")
  let reprint = plate_titles(
    3, "Part II. Plates\nin storage\nThe albums are kept here.",
  )
  let middle = plate_titles(2, "A record of last year is attached.")
  let west = plate_titles(
    1, "Chapter One. West Depot\nRead the inventory first.",
  )
  let east = plate_titles(
    1, "Chapter Two. East Depot\nRead the inventory first.",
  )
  let sheets : FixedArray[@citation.TitleSheet?] = [current, middle, west]
  assert_true(@citation.same_lineage(sheets, [reprint, middle, west], title))
  assert_false(@citation.same_lineage(sheets, [reprint, middle, east], title))
  assert_false(@citation.same_lineage(sheets, [reprint, None, west], title))
  assert_false(@citation.same_lineage(sheets, [reprint, west], title))
  assert_false(@citation.same_lineage(sheets, [reprint, west, middle], title))
  assert_false(@citation.same_lineage(sheets, sheets, "Part I"))
  assert_false(@citation.same_lineage([], sheets, title))
}

///|
test "a same-size location label and an unreadable sheet must not be skipped" {
  let title = "Part II. Plates in storage"
  let here = plate_titles(2, title)
  let a = plate_titles(1, "West Depot\nA record of the last visit.")
  let b = plate_titles(1, "East Depot\nA record of the last visit.")
  assert_true(@citation.same_lineage([here, a], [here, a], title))
  assert_false(@citation.same_lineage([here, a], [here, b], title))
  let pg = plate_page(title)
  assert_true(pg.title_sheet(10.0, [], 1, 1, false) is None)
  assert_true(pg.title_sheet(10.0, title_grid(title), 2, 1, false) is None)
  assert_true(pg.title_sheet(0.0, title_grid(title), 1, 1, false) is None)
}

///|
test "distinctive heading and complete word require different proofs" {
  let title = "Part II. Plates in storage"
  let a = "Part II. Plates\nin storage\nA record of the last visit."
  let cut = a.replace_all(old="Part II.", new="Part III.")
  let book = @citation.SpellingBook::new([a, cut]).unwrap()
  assert_true(book.unique_heading(title))
  assert_false(book.unique_heading("Plates in storage"))
  assert_false(
    @citation.SpellingBook::new([a, title]).unwrap().unique_heading(title),
  )
  let page = plate_page(a)
  let before = run_offset(a, "Arecord")
  assert_eq(
    page.preceding_heading(before, 10.0, title_grid(a), [], 1, 4, false, false),
    @citation.Heading(title, ""),
  )
  assert_eq(
    page.preceding_heading(before, 10.0, [], [], 1, 4, false, false),
    @citation.Blocked,
  )
  assert_eq(
    page.preceding_heading(0, 10.0, title_grid(a), [], 1, 4, false, false),
    @citation.Continue,
  )
}
