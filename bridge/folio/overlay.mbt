///|
#export_name("keepPrintedEdges")
pub fn keep_printed_edges(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  saved : FixedArray[Double],
  snap : FixedArray[Double],
  scale : Double,
) -> Bool {
  @citation.assess_edges(old, fresh, first, last, saved, snap, scale) ==
  KeepOriginal
}
