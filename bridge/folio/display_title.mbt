///|
#export_name("sameDisplayTitles")
pub fn same_display_titles(
  a : @citation.PrintedPage?,
  first : Int32,
  b : @citation.PrintedPage?,
  second : Int32,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  guard a is Some(u) else { return false }
  guard b is Some(v) else { return false }
  u.same_display_titles(first, v, second, left, right)
}
