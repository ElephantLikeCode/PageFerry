///|
#export_name("printedPair")
pub fn printed_pair(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  prior : Int32,
  revised : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  x.printed_pair(first, last, y, start, end, prior, revised, g, h)
}
