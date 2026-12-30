///|
#export_name("measureCounter")
pub fn measure_counter(
  p : @citation.PrintedPage?,
  index : Int32,
  total : Int32,
  g : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> @citation.PageCounter? {
  guard p is Some(page) else { return None }
  page.page_counter(index, total, g, view, unit)
}

///|
#export_name("counterRun")
pub fn counter_run(
  index : Int32,
  a : @citation.PageCounter?,
  b : @citation.PageCounter?,
  c : @citation.PageCounter?,
) -> @citation.CounterRun? {
  guard a is Some(x) else { return None }
  guard b is Some(y) else { return None }
  guard c is Some(z) else { return None }
  @citation.CounterRun::from_pages(index, x, y, z)
}

///|
#export_name("onlyCounterChanged")
pub fn only_counter_changed(
  a : @citation.CounterRun?,
  before : FixedArray[String],
  b : @citation.CounterRun?,
  after : FixedArray[String],
) -> Bool {
  guard a is Some(u) else { return false }
  guard b is Some(v) else { return false }
  u.explains_difference(before, v, after)
}
