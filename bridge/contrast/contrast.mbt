///|
#export_name("renderDifference")
pub fn difference(
  before : FixedArray[Byte],
  after : FixedArray[Byte],
  out : FixedArray[Byte],
) -> Int32 {
  @region.contrast(before, after, out, 32).unwrap_or(-1)
}
