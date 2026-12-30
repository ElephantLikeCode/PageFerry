///|
#export_name("previewFrame")
pub fn preview_frame(
  before : String,
  after : String,
  old_grid : FixedArray[Double],
  new_grid : FixedArray[Double],
  box : FixedArray[Double],
  w : Int32,
  h : Int32,
  old_pixels : FixedArray[Int32],
  new_pixels : FixedArray[Int32],
) -> Bool {
  @reading.preview_frame(
    before, after, old_grid, new_grid, box, w, h, old_pixels, new_pixels,
  )
}
