///|
#export_name("ligatureQuad")
pub fn ligature_quad(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  start : Int32,
  stop : Int32,
  at : Int32,
  saved : FixedArray[Double],
  draw : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  @citation.ligature_quad(old, fresh, start, stop, at, saved, draw, unit)
}
