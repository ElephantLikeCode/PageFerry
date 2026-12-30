///|
#export_name("reflowPage")
pub fn reflow_page(
  pages : @citation.SpellingBook?,
  index : Int32,
  page : @citation.PrintedPage?,
) -> @citation.ReflowPage? {
  guard pages is Some(book) else { return None }
  guard page is Some(p) else { return None }
  book.reflow_page(index, p)
}

///|
#export_name("suggestWrap")
pub fn suggest_wrap(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
) -> FixedArray[Int32] {
  guard left is Some(a) else { return [] }
  guard right is Some(b) else { return [] }
  guard a.suggest(first, last, b) is Some((i, j)) else { return [] }
  [i, j]
}

///|
#export_name("suggestWrapPage")
pub fn suggest_wrap_page(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.SpellingBook?,
) -> Int32 {
  guard left is Some(a) else { return -1 }
  guard right is Some(b) else { return -1 }
  a.suggest_page(first, last, b).unwrap_or(-1)
}

///|
#export_name("compareWrap")
pub fn compare_wrap(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32 {
  guard left is Some(a) else { return 0 }
  guard right is Some(b) else { return 0 }
  match a.compare_wrap(first, last, b, start, end, g, h) {
    Unresolved => 0
    CheckContext => 1
    VerifiedWrap => 2
  }
}

///|
#export_name("wrapExample")
pub fn wrap_example(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> FixedArray[String] {
  guard left is Some(a) else { return [] }
  guard right is Some(b) else { return [] }
  guard a.break_example(first, last, b, start, end) is Some((old, next)) else {
    return []
  }
  [old, next]
}

///|
#export_name("familyWrap")
pub fn family_wrap(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  a.family_wrap(first, last, b, start, end, g, h)
}

///|
#export_name("retainedCompound")
pub fn retained_compound(
  left : @citation.Passage?,
  right : @citation.Passage?,
  source : @citation.SpellingBook?,
  target : @citation.SpellingBook?,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  guard source is Some(u) else { return false }
  guard target is Some(v) else { return false }
  a.retained_compound(b, u, v, g, h)
}

///|
#export_name("nearbyChange")
pub fn nearby_change(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> FixedArray[Int32] {
  guard left is Some(a) else { return [] }
  guard right is Some(b) else { return [] }
  guard a.nearby_change(first, last, b, start, end) is Some((i, j, u, v)) else {
    return []
  }
  [i, j, u, v]
}
