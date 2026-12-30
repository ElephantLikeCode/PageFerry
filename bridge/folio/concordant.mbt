///|
#export_name("commonContext")
pub fn common_context(
  a : @citation.Passage?,
  b : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  x.common_context(y, old, next)
}

///|
#export_name("coherentRanges")
pub fn coherent_ranges(runs : FixedArray[Int32]) -> Bool {
  @citation.coherent_ranges(runs)
}
