///|
#export_name("wrappedLigature")
pub fn wrapped_ligature(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  i : Int32,
  j : Int32,
  k : Int32,
  saved : FixedArray[Double],
  draw : FixedArray[Double],
  unit : Double,
) -> FixedArray[Double] {
  @citation.wrapped_ligature(old, fresh, i, j, k, saved, draw, unit)
}
