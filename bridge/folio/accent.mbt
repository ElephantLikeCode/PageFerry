///|
#export_name("accentedOrigin")
pub fn accented_origin(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  from : Int32,
  to : Int32,
  left : String,
  right : String,
  x : Double,
  unit : Double,
) -> Bool {
  @citation.accented_origin(old, fresh, from, to, left, right, x, unit)
}
