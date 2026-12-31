///|
#export_name("folioHeading")
pub fn folio_heading(
  page : @citation.PrintedPage?,
  before : Int32,
  size : Double,
  grid : FixedArray[Double],
  hints : FixedArray[String],
  number : Int32,
  total : Int32,
  measured : Bool,
  running_doi : Bool,
) -> FixedArray[String] {
  guard page is Some(sheet) else { return [] }
  match
    sheet.preceding_heading(
      before, size, grid, hints, number, total, measured, running_doi,
    ) {
    Blocked => []
    Continue => [""]
    Heading(name, prior) => [name, prior]
  }
}
