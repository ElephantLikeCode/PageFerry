///|
#export_name("bracketPage")
pub fn bracket_page(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.SpellingBook?,
) -> Int32 {
  guard a is Some(s) else { return -1 }
  guard b is Some(t) else { return -1 }
  s.bracket_page(first, last, t).unwrap_or(-1)
}

///|
#export_name("bracketRange")
pub fn bracket_range(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
) -> FixedArray[Int32] {
  guard a is Some(s) else { return [] }
  guard b is Some(t) else { return [] }
  guard s.bracket_range(first, last, t) is Some((x, y)) else { return [] }
  [x, y]
}

///|
#export_name("curlyPage")
pub fn curly_page(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.SpellingBook?,
) -> Int32 {
  guard a is Some(s) else { return -1 }
  guard b is Some(t) else { return -1 }
  s.curly_page(first, last, t).unwrap_or(-1)
}

///|
#export_name("curlyRange")
pub fn curly_range(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
) -> FixedArray[Int32] {
  guard a is Some(s) else { return [] }
  guard b is Some(t) else { return [] }
  guard s.curly_range(first, last, t) is Some((x, y)) else { return [] }
  [x, y]
}

///|
#export_name("displayFrame")
pub fn display_frame(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> Bool {
  guard a is Some(s) else { return false }
  guard b is Some(t) else { return false }
  s.display_frame(first, last, t, start, end)
}
