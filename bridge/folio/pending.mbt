///|
#export_name("pendingBreak")
pub fn pending_break(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> FixedArray[String] {
  guard left is Some(a) else { return [] }
  guard right is Some(b) else { return [] }
  guard a.pending_break(first, last, b, start, end) is Some((before, after)) else {
    return []
  }
  [before, after]
}
