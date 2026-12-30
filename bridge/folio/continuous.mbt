///|
#export_name("continuousQuote")
pub fn continuous_quote(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
) -> FixedArray[Int32] {
  guard a is Some(source) else { return [] }
  guard b is Some(target) else { return [] }
  guard source.continuous_quote(first, last, target) is Some((i, j)) else {
    return []
  }
  [i, j]
}
