///|
#export_name("buildChapters")
pub fn build_index(rows : FixedArray[FixedArray[String]]) -> @section.Chapters? {
  @section.chapters(rows)
}

///|
#export_name("readChapter")
pub fn place(index : @section.Chapters?, page : Int32, line : Int32) -> String {
  guard index is Some(book) else { return "" }
  guard book.place(page, line) is Some(w) else { return "" }
  let zone = match w.part {
    Report => "report"
    Reply => "reply"
    AfterReply => "interrupted"
  }
  @json.ToJson::to_json(
    (zone, w.reviewer, w.titles.map(t => (t.page, t.line, t.literal))),
  ).stringify()
}

///|
fn passage(
  book : @section.Chapters,
  p : FixedArray[Int32],
  words : FixedArray[String],
) -> @section.Reading? {
  if p.length() != 3 || p[2] < p[1] || words.length() != 3 {
    return None
  }
  guard book.place(p[0], p[1]) is Some(label) else { return None }
  if book.place(p[0], p[2]) != Some(label) {
    return None
  }
  for h in label.titles {
    if h.page == p[0] && h.line >= p[1] {
      return None
    }
  }
  Some({
    place: label,
    words: { before: words[0], selected: words[1], after: words[2], },
  })
}

///|
#export_name("pairByChapter")
pub fn compare(
  first : @section.Chapters?,
  revised : @section.Chapters?,
  addresses : FixedArray[FixedArray[Int32]],
  text : FixedArray[FixedArray[String]],
) -> FixedArray[Int32] {
  guard first is Some(old_book) else { return [] }
  guard revised is Some(new_book) else { return [] }
  if addresses.length() != text.length() ||
    text.length() < 2 ||
    text.length() > 13 {
    return []
  }
  guard passage(old_book, addresses[0], text[0]) is Some(old) else { return [] }
  let proposed = []
  for i in 1..<text.length() {
    guard passage(new_book, addresses[i], text[i]) is Some(row) else {
      return []
    }
    proposed.push(row)
  }
  guard @section.corresponding(old, proposed) is Some(result) else { return [] }
  [
    result.index,
    result.before,
    result.after,
    if result.together {
      1
    } else {
      0
    },
  ]
}

///|
#export_name("crossesReply")
pub fn interrupted_move(
  first : @section.Chapters?,
  p : Int32,
  k : Int32,
  last : @section.Chapters?,
  q : Int32,
  l : Int32,
) -> Int32 {
  guard first is Some(a) else { return 0 }
  guard last is Some(b) else { return 0 }
  guard a.place(p, k) is Some(old) else { return 0 }
  guard b.place(q, l) is Some(fresh) else { return 0 }
  if !@section.needs_check(old, fresh) {
    return 0
  }
  if old.part == AfterReply {
    -1
  } else if fresh.part == AfterReply {
    1
  } else {
    0
  }
}

///|
#export_name("overlappingClaims")
pub fn overlaps(rects : FixedArray[FixedArray[Int32]]) -> FixedArray[Int32] {
  if rects.length() > 32768 {
    return []
  }
  let inputs : Array[@section.Region] = []
  for r in rects {
    if r.length() != 3 {
      return []
    }
    inputs.push({ page: r[0], start: r[1], end: r[2], })
  }
  guard @section.intersections(inputs) is Some(repeated) else { return [] }
  FixedArray::makei(repeated.length(), i => if repeated[i] { 1 } else { 0 })
}
