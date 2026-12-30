///|
#export_name("terminalOperator")
pub fn terminal_operator(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  index : Int32,
  at : Int32,
  saved : FixedArray[Double],
  unit : Double,
  left : FixedArray[Int32],
  right : FixedArray[Int32],
) -> FixedArray[Double] {
  @citation.terminal_operator(old, fresh, index, at, saved, unit, left, right)
}
