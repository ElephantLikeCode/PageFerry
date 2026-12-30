///|
#export_name("offsetWrap")
pub fn offset_wrap(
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
  a.offset_wrap(first, last, b, start, end, g, h)
}
