///|
#export_name("locatePrinted")
pub fn locate_printed(
  page : String,
  cuts : FixedArray[Int32],
  query : String,
  before : String,
  after : String,
) -> FixedArray[Int32] {
  @reading.locate_printed(page, cuts, query, before, after)
}
