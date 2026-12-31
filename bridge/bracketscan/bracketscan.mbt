///|
#export_name("adjacentBracketLabels")
pub fn printed_pairs(excerpts : FixedArray[String]) -> FixedArray[String] {
  if excerpts.length() < 3 || excerpts.length() > 13 {
    return []
  }
  let tails = Array::makei(excerpts.length(), i => excerpts[i])
  guard @measurement.printed_pairs(tails) is Some(labels) else { return [] }
  FixedArray::makei(labels.length(), i => labels[i])
}
