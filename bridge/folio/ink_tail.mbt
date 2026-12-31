///|
#export_name("preservedTail")
pub fn preserved_tail(
  saved : FixedArray[Double],
  drawn : FixedArray[Double],
  old : FixedArray[Int32],
  fresh : FixedArray[Int32],
  width : Int32,
  height : Int32,
) -> Bool {
  @citation.preserved_tail(saved, drawn, old, fresh, width, height)
}
