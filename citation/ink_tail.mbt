///|
/// A two-line selection sometimes ends beyond the last glyph origin the
/// extractor reports. Compare the two unannotated crops of the first
/// rectangle at four pixels per point. Require visible, detached ink in
/// the part the ordinary reconstruction would lose. Match the *entire*
/// two-line shape in the host before reusing either rectangle. Never
/// infer any missing letters or change an annotation's review status.
pub fn preserved_tail(
  saved : FixedArray[Double],
  drawn : FixedArray[Double],
  old : FixedArray[Int32],
  fresh : FixedArray[Int32],
  width : Int32,
  height : Int32,
) -> Bool {
  if saved.length() != 16 ||
    drawn.length() != 16 ||
    width < 28 ||
    width > 384 ||
    height < 24 ||
    height > 150 ||
    old.length() != width * height ||
    fresh.length() != old.length() {
    return false
  }
  for k in [0, 8] {
    if !horizontal(saved, k) || !horizontal(drawn, k) {
      return false
    }
    let em = saved[k + 1] - saved[k + 5]
    if em < 6.0 ||
      em > 36.0 ||
      (saved[k] - drawn[k]).abs() > em * 0.20 ||
      (saved[k + 1] - drawn[k + 1]).abs() > em * 0.22 ||
      (saved[k + 5] - drawn[k + 5]).abs() > em * 0.22 ||
      (k == 8 && (saved[k + 2] - drawn[k + 2]).abs() > em * 0.10) {
      return false
    }
  }
  let h = saved[1] - saved[5]
  let gap = saved[2] - drawn[2]
  if !(gap >= 0.22 * h &&
    gap <= 1.1 * h &&
    drawn[2] > saved[0] + h &&
    saved[5] >= saved[9] &&
    saved[5] - saved[9] < h &&
    saved[0] > saved[10] &&
    (saved[9] - saved[13] - h).abs() <= 0.08 * h &&
    ((saved[2] - saved[0]) * 4.0 - width.to_double()).abs() <= 0.51 &&
    (h * 4.0 - height.to_double()).abs() <= 0.51) {
    return false
  }
  let margin = width - (gap * 4.0).to_int()
  let mut body = 0
  let columns = FixedArray::make(width, 0)
  for y in 0..<height {
    for x in 0..<width {
      let i = y * width + x
      if old[i] != fresh[i] || !(old[i] is (0 | 1)) {
        return false
      }
      if old[i] == 0 {
        continue
      }
      if x < margin {
        body += 1
      }
      columns[x] += 1
    }
  }
  // The printed line ends in a small horizontal stroke. A vertical
  // neighbour, a full extra letter or a blank overhang does not suffice.
  let mut end = width - 1
  while end > margin && columns[end] == 0 {
    end -= 1
  }
  let mut start = end
  while start > margin && columns[start - 1] != 0 {
    start -= 1
  }
  if start <= margin || end >= width - 1 {
    return false
  }
  let mut high = height
  let mut low = -1
  let mut count = 0
  for x in start..<=end {
    for y in 0..<height {
      if old[y * width + x] == 1 {
        high = high.min(y)
        low = low.max(y)
        count += 1
      }
    }
  }
  let w = end - start + 1
  let d = low - high + 1
  body >= 40 &&
  count >= 8 &&
  w >= 5 &&
  d >= 1 &&
  w >= d * 2 &&
  d * 4 <= height &&
  2 * count >= w * d &&
  high >= height / 4 &&
  low < height * 4 / 5
}
