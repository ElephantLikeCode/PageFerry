///|
#export_name("stampStart")
pub fn stamp_start(line : String, count : Int32) -> Int32 {
  guard count >= 10 && count <= 850 && @citation.bound_heading(line) is Some(h) else {
    return 0
  }
  if h.last - h.first + 1 == count {
    h.first
  } else {
    0
  }
}

///|
#export_name("appendAtFoot")
pub fn append_at_foot(
  s : @citation.PageSeries,
  index : Int32,
  base : Int32,
  p : @citation.PrintedPage?,
  g : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> Bool {
  guard p is Some(page) else { return false }
  s.append_at_foot(index, base, page, g, view, unit)
}

///|
#export_name("stableOpening")
pub fn stable_opening(a : @citation.Passage?, b : @citation.Passage?) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  x.stable_opening(y)
}
