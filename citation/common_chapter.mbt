///|
/// A complete path ending at an explicitly larger, independently unique
/// heading. In particular a damaged cover *before* that heading is not
/// part of the path. A gap inside the path is never crossed.
priv struct BoundChapter {
  child : Double
  peer : String
  label : String
  parent : String
  height : Double
}

///|
fn enclosing(sheets : FixedArray[TitleSheet?], name : String) -> BoundChapter? {
  if sheets.is_empty() ||
    sheets.length() > 8 ||
    name.length() < 5 ||
    name.length() > 200 {
    return None
  }
  guard sheets[0] is Some(start) else { return None }
  if sheets.length() > start.page {
    return None
  }
  let mut at = 0.0
  let mut peer = ""
  let mut label = ""
  for i in 0..<sheets.length() {
    guard sheets[i] is Some(s) else { return None }
    if s.count != start.count || s.page != start.page - i {
      return None
    }
    for (title, size) in s.items {
      if size > 0.0 && title == name {
        if i != 0 || at > 0.0 {
          return None
        }
        at = size
        continue
      }
      if at == 0.0 {
        continue
      }
      if size == 0.0 {
        if peer == "" {
          if label != "" {
            return None
          }
          label = title
        }
      } else if size > 1.085 * at {
        // A marginal size difference does not establish a parent.
        if size < 1.14 * at || title.length() < 5 || title.length() > 200 {
          return None
        }
        return Some({ child: at, peer, label, parent: title, height: size, })
      } else if peer == "" && size >= 0.94 * at {
        peer = title
      }
    }
    if at == 0.0 {
      return None
    }
  }
  None
}

///|
/// Require two distinct unique levels, and keep the nearest peer and
/// free-standing label as vetoes. Sheets are ordered backwards from the
/// one containing the nearest heading. Use with a verified quotation in
/// that section. The returned title is a reading aid, not a destination.
pub fn common_chapter(
  a : SpellingBook,
  left : FixedArray[TitleSheet?],
  b : SpellingBook,
  right : FixedArray[TitleSheet?],
  title : String,
) -> String? {
  guard enclosing(left, title) is Some(p) else { return None }
  guard enclosing(right, title) is Some(q) else { return None }
  if p.label != q.label ||
    p.peer != q.peer ||
    p.parent != q.parent ||
    (p.child - q.child).abs() > 0.10 * p.child.min(q.child) ||
    (p.height - q.height).abs() > 0.10 * p.height.min(q.height) ||
    !a.unique_heading(title) ||
    !b.unique_heading(title) ||
    !a.unique_heading(p.parent) ||
    !b.unique_heading(p.parent) {
    return None
  }
  Some(p.parent)
}
