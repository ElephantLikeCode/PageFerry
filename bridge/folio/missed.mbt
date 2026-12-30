///|
#export_name("missedEnd")
pub fn missed_end(
  g : FixedArray[Double],
  at : Int32,
  saved : FixedArray[Double],
  unit : Double,
) -> Bool {
  @citation.missed_end(g, at, saved, unit)
}
