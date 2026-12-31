///|
#export_name("sharedLine")
pub fn shared_line(
  a : FixedArray[Double],
  b : FixedArray[Double],
  start : Int32,
  stop : Int32,
  at : Int32,
  box : FixedArray[Double],
  runs : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  @citation.shared_line(a, b, start, stop, at, box, runs, unit)
}
