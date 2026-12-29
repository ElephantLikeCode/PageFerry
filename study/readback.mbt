///|
/// Independent geometry path. The PDF host provides counts, axis-aligned
/// glyph bounds and the original annotation vertices, never classifications.
#derive(FromJson)
priv struct Destination {
  id : String
  kind : String
  page : Int32?
  after : Array[(Int32, Int32)]
}

///|
#derive(FromJson)
priv struct Region {
  copy : Int32
  id : String
  vertices : Array[Double]
}

///|
struct Copies {
  pages : Int32
  targets : Array[Destination]
  written : FixedArray[String]
  orphan : FixedArray[Int32]
  mut next : Int32
  mut broken : Bool
}

///|
#export_name("beginCopies")
pub fn begin_copies(pages : Int32, records : String) -> Copies? {
  if pages < 1 || pages > 50000 || records.length() > 32000000 {
    return None
  }
  let targets : Array[Destination] = @json.from_json(@json.parse(records)) catch {
    _ => return None
  }
  if targets.length() < 1 || targets.length() > 9999 {
    return None
  }
  for i, d in targets {
    if case_number("/" + d.id, "") != Some(i) {
      return None
    }
    match d.page {
      None =>
        if (d.kind != "unknown" && d.kind != "veto") || !d.after.is_empty() {
          return None
        }
      Some(page) => {
        if page < 0 ||
          page >= pages ||
          d.after.is_empty() ||
          (d.kind != "printed" && d.kind != "joined" && d.kind != "editorial") {
          return None
        }
        for (row, col) in d.after {
          if row < 0 || col < 0 {
            return None
          }
        }
      }
    }
  }
  Some({
    pages,
    targets,
    written: FixedArray::make(2 * targets.length(), "."),
    orphan: [0, 0],
    next: 0,
    broken: false,
  })
}

///|
/// Use the enclosing rectangle for each individual quadrilateral, not
/// one envelope spanning several lines. Winding order does not matter.
fn boxes_for(vertices : Array[Double]) -> FixedArray[Double]? {
  if vertices.is_empty() ||
    vertices.length() % 8 != 0 ||
    vertices.length() > 524288 {
    return None
  }
  let boxes = FixedArray::make(vertices.length() / 2, 0.0)
  for offset = 0; offset < vertices.length(); offset = offset + 8 {
    let mut left = vertices[offset]
    let mut top = vertices[offset + 1]
    let mut right = left
    let mut bottom = top
    for i = offset; i < offset + 8; i = i + 2 {
      let x = vertices[i]
      let y = vertices[i + 1]
      if !x.is_finite() || !y.is_finite() {
        return None
      }
      if x < left {
        left = x
      }
      if x > right {
        right = x
      }
      if y < top {
        top = y
      }
      if y > bottom {
        bottom = y
      }
    }
    boxes[offset / 2] = left
    boxes[offset / 2 + 1] = top
    boxes[offset / 2 + 2] = right
    boxes[offset / 2 + 3] = bottom
  }
  Some(boxes)
}

///|
fn compare_region(
  target : Destination,
  page : Int32,
  sheet : @glyphs.GlyphSheet,
  vertices : Array[Double],
) -> String? {
  guard boxes_for(vertices) is Some(r) else { return None }
  guard sheet.covered(r) is Some(covered) else { return None }
  guard target.page is Some(wanted) else {
    return Some(if target.kind == "veto" { "!" } else { "?" })
  }
  if page != wanted {
    return Some("w")
  }
  guard @glyphs.check_glyphs(target.after, covered) is Some(g) else {
    return None
  }
  Some(
    match g.coverage {
      Identical => "="
      MissingGlyphs => if g.close() { "P" } else { "p" }
      ExtraGlyphs => if g.close() { "E" } else { "e" }
      Shifted | Reordered => if g.close() { "S" } else { "s" }
      Empty => "b"
      Disjoint => "d"
    },
  )
}

///|
/// Consume all pages in order, including pages with no marks. The caller
/// can release page geometry immediately. A corrupt record or skipped
/// page invalidates the entire run even if the caller ignores the error.
#export_name("inspectSheet")
pub fn inspect_sheet(
  book : Copies?,
  page : Int32,
  counts : FixedArray[Int32],
  boxes : FixedArray[Double],
  marks : String,
) -> Bool {
  guard book is Some(a) else { return false }
  if a.broken {
    return false
  }
  a.broken = true
  if page != a.next || page >= a.pages || marks.length() > 32000000 {
    return false
  }
  let regions : Array[Region] = @json.from_json(@json.parse(marks)) catch {
    _ => return false
  }
  guard @glyphs.GlyphSheet::new(counts, boxes) is Some(sheet) else {
    return false
  }
  for note in regions {
    if note.copy != 0 && note.copy != 1 {
      return false
    }
    if note.id == "" {
      a.orphan[note.copy] += 1
      continue
    }
    guard case_number("/" + note.id, "") is Some(i) else { return false }
    if i >= a.targets.length() {
      return false
    }
    let slot = note.copy * a.targets.length() + i
    guard compare_region(a.targets[i], page, sheet, note.vertices) is Some(code) else {
      return false
    }
    a.written[slot] = if a.written[slot] == "." { code } else { "r" }
  }
  a.next += 1
  a.broken = false
  true
}

///|
#derive(ToJson)
priv struct Readback {
  automatic : String
  all_suggestions : String
  unassigned : Int32
  second_unassigned : Int32
}

///|
#export_name("finishCopies")
pub fn finish_copies(book : Copies?) -> String {
  guard book is Some(a) else { return "" }
  if a.broken || a.next != a.pages {
    return ""
  }
  let auto = StringBuilder()
  let all = StringBuilder()
  let n = a.targets.length()
  for i in 0..<n {
    auto.write_string(a.written[i])
    all.write_string(a.written[n + i])
  }
  let result : Readback = {
    automatic: auto.to_string(),
    all_suggestions: all.to_string(),
    unassigned: a.orphan[0],
    second_unassigned: a.orphan[1],
  }
  @json.ToJson::to_json(result).stringify()
}
