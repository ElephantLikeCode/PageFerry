///|
#export_name("pairedMargins")
pub fn paired_margins(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  guard a is Some(u) else { return false }
  guard b is Some(v) else { return false }
  u.paired_margins(first, last, v, start, end, left, right)
}
