///|
#export_name("titleSheet")
pub fn title_sheet(
  page : @citation.PrintedPage?,
  size : Double,
  grid : FixedArray[Double],
  number : Int32,
  total : Int32,
  measured : Bool,
) -> @citation.TitleSheet? {
  guard page is Some(sheet) else { return None }
  sheet.title_sheet(size, grid, number, total, measured)
}

///|
#export_name("sameLineage")
pub fn same_lineage(
  previous : FixedArray[@citation.TitleSheet?],
  current : FixedArray[@citation.TitleSheet?],
  title : String,
) -> Bool {
  @citation.same_lineage(previous, current, title)
}
