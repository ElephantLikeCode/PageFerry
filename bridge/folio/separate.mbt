///|
#export_name("competingCopy")
pub fn competing_copy(
  a : @citation.Passage?,
  b : @citation.Passage?,
  c : @citation.Passage?,
) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  guard c is Some(z) else { return false }
  x.competing_copy(y, z)
}
