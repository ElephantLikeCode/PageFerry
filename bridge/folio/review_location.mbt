///|
#export_name("reviewLocation")
pub fn review_location(
  a : @citation.ReflowPage?,
  i : Int32,
  j : Int32,
  b : @citation.SpellingBook?,
) -> FixedArray[Int32] {
  guard a is Some(x) else { return [] }
  guard b is Some(y) else { return [] }
  guard x.review_location(i, j, y) is Some((k, lo, hi)) else { return [] }
  [k, lo, hi]
}

///|
#export_name("reviewInterval")
pub fn review_interval(
  a : @citation.ReflowPage?,
  i : Int32,
  j : Int32,
) -> FixedArray[Int32] {
  guard a is Some(x) else { return [] }
  guard x.review_interval(i, j) is Some((first, last)) else { return [] }
  [first, last]
}
