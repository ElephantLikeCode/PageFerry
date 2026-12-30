///|
#export_name("quotationWindows")
pub fn quotation_windows(
  a : @citation.Passage?,
  b : @citation.Passage?,
  c : @citation.Passage?,
) -> FixedArray[Int32] {
  guard a is Some(x) else { return [] }
  guard b is Some(y) else { return [] }
  guard c is Some(z) else { return [] }
  x.quotation_windows(y, z)
}
