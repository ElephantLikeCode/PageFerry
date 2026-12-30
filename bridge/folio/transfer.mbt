///|
#export_name("translateHighlight")
pub fn translate_highlight(
  old : FixedArray[Double],
  fresh : FixedArray[Double],
  first : Int32,
  last : Int32,
  start : Int32,
  saved : FixedArray[Double],
  rebuilt : FixedArray[Double],
  scale : Double,
) -> FixedArray[Double] {
  @citation.translated_highlight(
    old, fresh, first, last, start, saved, rebuilt, scale,
  )
}
