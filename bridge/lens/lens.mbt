///|
#export_name("printedMarkWindow")
pub fn view(
  w : Double,
  h : Double,
  points : FixedArray[Double],
  end : Int32,
  compact : Bool,
) -> FixedArray[Double] {
  let focus : @region.Focus = match end {
    0 => Whole
    1 => FirstLeft
    2 => FirstRight
    3 => LastRight
    _ => return []
  }
  guard @region.window(w, h, points, focus, compact) is Some(v) else {
    return []
  }
  [v.left, v.top, v.width, v.height]
}
