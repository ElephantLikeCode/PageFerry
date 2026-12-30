///|
#export_name("unchangedInterval")
pub fn unchanged_interval(
  u : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  v : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> Bool {
  guard u is Some(a) else { return false }
  guard v is Some(b) else { return false }
  a.unchanged_interval(first, last, b, start, end, before, after)
}
