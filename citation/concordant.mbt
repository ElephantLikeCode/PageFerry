///|
/// For a reader considering several notes under one changed heading.
/// This never authorises an automatic transfer. Both books must identify
/// one and only one occurrence with the same words on either side.
pub fn Passage::common_context(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  let n = a.last - a.first
  let reach = 48
  n >= 4 &&
  n <= 280 &&
  n == b.last - b.first &&
  a.printed() == b.printed() &&
  a.frame_ok(b, reach, old, next) &&
  a.window(reach, reach) == b.window(reach, reach)
}

///|
/// A review sheet is a monotonically ordered list of pairs of disjoint
/// half-open intervals. One entry is reviewed with the standard controls.
/// Refuse crossed matches, identical destinations and overly long sheets.
pub fn coherent_ranges(intervals : FixedArray[Int32]) -> Bool {
  if intervals.length() % 4 != 0 ||
    intervals.length() < 8 ||
    intervals.length() > 48 {
    return false
  }
  let mut left = 0
  let mut right = 0
  for i in 0..<(intervals.length() / 4) {
    let start = intervals[4 * i]
    let end = intervals[4 * i + 1]
    let at = intervals[4 * i + 2]
    let stop = intervals[4 * i + 3]
    if start < left ||
      at < right ||
      end <= start ||
      stop <= at ||
      end - start != stop - at ||
      end - start < 4 ||
      end - start > 280 {
      return false
    }
    left = end
    right = stop
  }
  true
}
