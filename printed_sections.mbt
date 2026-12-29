///|
/// An observation from the *printed* page. A positive folio is a row in
/// a printed contents table. Body occurrences carry the chapter wording.
/// The web adapter supplies only bounded labels, never outline destinations.
#derive(FromJson)
pub(all) struct PrintedSection {
  code : String
  parent : String
  unit : String
  title : String
  chapter : String
  page : Int32
  folio : Int32
}

///|
/// Count distinct physical leaves, not entries on the same leaf. Exclude
/// repeated codes even when only one occurrence has an undamaged title.
/// Ambiguous pagination regimes are not a reliable way to find a section.
fn printed_index(entries : Array[PrintedSection]) -> Map[String, Int32] {
  let out : Map[String, Int32] = Map([])
  let contents : Map[String, Int32] = Map([])
  let body : Map[String, Int32] = Map([])
  for i, row in entries {
    if row.page < 0 ||
      row.page >= 2400 ||
      row.folio < 0 ||
      row.folio > 99999 ||
      row.code == "" ||
      row.code.length() > 23 ||
      row.title.length() > 212 ||
      row.chapter.length() > 212 {
      return out
    }
    let index = if row.folio > 0 { contents } else { body }
    index[row.code] = if index.contains(row.code) { -1 } else { i }
  }
  let offsets : Map[Int32, Map[Int32, Bool]] = Map([])
  let matched : Map[String, Int32] = Map([])
  for id, i in body {
    guard contents.get(id) is Some(j) else { continue }
    if i < 0 || j < 0 {
      continue
    }
    let p = entries[i]
    let t = entries[j]
    if p.title == "" ||
      p.title != t.title ||
      t.page >= p.page ||
      p.unit == "" ||
      p.unit != t.unit ||
      p.parent != t.parent ||
      p.page + 1 < t.folio {
      continue
    }
    let delta = p.page + 1 - t.folio
    if !offsets.contains(delta) {
      offsets[delta] = Map([])
    }
    offsets[delta][p.page] = true
    matched[id] = delta
  }
  let mut offset = -1
  for delta, pages in offsets {
    if pages.length() >= 4 {
      if offset != -1 {
        return out
      }
      offset = delta
    }
  }
  for key, value in matched {
    if value == offset {
      out[key] = body[key]
    }
  }
  out
}

///|
/// A section has to be backed by another section on a different leaf
/// in the same chapter on each side. A revised ancestor blocks children.
/// The adapter still checks the actual highlighted glyphs and typography.
pub fn printed_sections(
  left : Array[PrintedSection],
  right : Array[PrintedSection],
) -> Array[Int32] {
  if left.length() > 25000 || right.length() > 25000 {
    return []
  }
  let result = Array::make(left.length(), -1)
  let a = printed_index(left)
  let b = printed_index(right)
  let shared : Map[String, Int32] = Map([])
  let lhs : Map[String, Map[Int32, Bool]] = Map([])
  let rhs : Map[String, Map[Int32, Bool]] = Map([])
  for id, i in a {
    guard b.get(id) is Some(j) else { continue }
    let p = left[i]
    let q = right[j]
    if p.title != q.title ||
      p.chapter == "" ||
      p.chapter != q.chapter ||
      p.unit != q.unit ||
      p.parent != q.parent {
      continue
    }
    shared[id] = j
    let key = p.unit + ":" + p.chapter
    if !lhs.contains(key) {
      lhs[key] = Map([])
      rhs[key] = Map([])
    }
    lhs[key][p.page] = true
    rhs[key][q.page] = true
  }
  for id, j in shared {
    let i = a[id]
    let row = left[i]
    let key = row.unit + ":" + row.chapter
    if lhs[key].length() < 2 || rhs[key].length() < 2 {
      continue
    }
    let mut ancestor = row.parent
    let mut count = 0
    while ancestor != "" && count < 4 && shared.contains(ancestor) {
      let up = left[a[ancestor]]
      let to = right[shared[ancestor]]
      if up.unit != row.unit ||
        up.chapter != row.chapter ||
        up.page > row.page ||
        to.page > right[j].page {
        break
      }
      ancestor = up.parent
      count += 1
    }
    if ancestor == "" {
      result[i] = j
    }
  }
  result
}
