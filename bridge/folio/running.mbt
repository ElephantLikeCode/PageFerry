///|
#export_name("interruptedNumber")
pub fn interrupted_number(
  index : Int32,
  before : String,
  label : String,
  after : String,
) -> Bool {
  @citation.interrupted_number(index, before, label, after)
}

///|
#export_name("runningHeads")
pub fn running_heads(start : Int32) -> @citation.RunningHeads {
  @citation.RunningHeads::new(start)
}

///|
#export_name("appendHead")
pub fn append_head(
  heads : @citation.RunningHeads,
  index : Int32,
  page : @citation.PrintedPage?,
  grid : FixedArray[Double],
  box : FixedArray[Double],
  unit : Double,
) -> Bool {
  guard page is Some(p) else { return false }
  heads.append(index, p, grid, box, unit)
}

///|
#export_name("runningHeader")
pub fn running_header(
  a : @citation.Passage?,
  b : @citation.Passage?,
  from : Int32,
  to : Int32,
  left : @citation.RunningHeads,
  right : @citation.RunningHeads,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  x.running_header(y, from, to, left, right, old, next)
}
