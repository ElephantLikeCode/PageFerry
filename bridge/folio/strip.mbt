///|
#export_name("measuredStrip")
pub fn measured_strip(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  index : Int32,
  at : Int32,
  saved : FixedArray[Double],
  unit : Double,
  first : FixedArray[Int32],
  second : FixedArray[Int32],
  mode : Int32,
) -> FixedArray[Double] {
  @citation.measured_strip(
    old, fresh, index, at, saved, unit, first, second, mode,
  )
}
