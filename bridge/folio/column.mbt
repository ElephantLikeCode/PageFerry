///|
#export_name("strongerRun")
pub fn stronger_run(
  a : String,
  lo : Int32,
  hi : Int32,
  initial : String,
  other : Int32,
  secondary : String,
  here : Int32,
) -> Bool {
  @citation.stronger_run(a, lo, hi, initial, other, secondary, here)
}

///|
#export_name("constantSet")
pub fn constant_set(
  a : FixedArray[Double],
  b : FixedArray[Double],
  start : Int32,
  other : Int32,
  count : Int32,
  unit : Double,
  fixed : Bool,
) -> Bool {
  @citation.constant_set(a, b, start, other, count, unit, fixed)
}

///|
#export_name("unlistedSign")
pub fn unlisted_sign(
  a : FixedArray[Int32],
  b : FixedArray[Int32],
  width : Int32,
  height : Int32,
  margin : Int32,
) -> Bool {
  @citation.unlisted_sign(a, b, width, height, margin)
}
