///|
#export_name("detachedCloser")
pub fn detached_closer(
  left : FixedArray[Double],
  right : FixedArray[Double],
  start : Int32,
  second : Int32,
  end : Int32,
  peer : Int32,
  saved : FixedArray[Double],
  unit : Double,
  suffix : String,
) -> Bool {
  @citation.detached_closer(
    left, right, start, second, end, peer, saved, unit, suffix,
  )
}
