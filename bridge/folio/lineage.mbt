///|
#export_name("sameLines")
pub fn same_lines(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> Bool {
  guard left is Some(a) else { return false }
  guard right is Some(b) else { return false }
  a.same_lines(first, last, b, start, end)
}
