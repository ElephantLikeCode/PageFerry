///|
#export_name("scaleLabel")
pub fn scale_label(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  start : Int32,
  saved : FixedArray[Double],
  rebuilt : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  @citation.scaled_label(old, fresh, first, last, start, saved, rebuilt, unit)
}
