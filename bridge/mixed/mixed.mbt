///|
#export_name("locateMixed")
pub fn locate_mixed(
  page : String,
  cuts : FixedArray[Int32],
  query : String,
  removed : FixedArray[Int32],
  before : String,
  after : String,
) -> FixedArray[Int32] {
  @reading.locate_mixed(page, cuts, query, removed, before, after)
}
