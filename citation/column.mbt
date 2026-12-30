///|
/// Count shared characters next to a quotation. Compare the left and
/// right independently: a common formula caption often repeats verbatim.
fn clip_run(
  a : String,
  b : String,
  ai : Int32,
  bi : Int32,
  backwards : Bool,
) -> Int32 {
  let mut n = 0
  while n < 192 {
    let x = if backwards { ai - 1 - n } else { ai + n }
    let y = if backwards { bi - 1 - n } else { bi + n }
    if x < 0 || y < 0 || x >= a.length() || y >= b.length() || a[x] != b[y] {
      break
    }
    n += 1
  }
  n
}

///|
/// A short quotation has been sent to another page. The same-page
/// alternative must beat that copy on *both* sides and keep a long run
/// of printed text. A tie on either side is insufficient.
pub fn stronger_run(
  a : String,
  lo : Int32,
  hi : Int32,
  initial : String,
  other : Int32,
  secondary : String,
  here : Int32,
) -> Bool {
  let n = hi - lo
  if lo < 0 ||
    lo >= hi ||
    hi > a.length() ||
    n < 6 ||
    n >= 16 ||
    other < 0 ||
    other > initial.length() - n ||
    here < 0 ||
    here > secondary.length() - n {
    return false
  }
  if a[lo:hi] != initial[other:other + n] ||
    a[lo:hi] != secondary[here:here + n] {
    return false
  }
  let l = clip_run(a, secondary, lo, here, true)
  let r = clip_run(a, secondary, hi, here + n, false)
  if l < 64 || r < 64 || l + r < 220 {
    return false
  }
  let ul = clip_run(a, initial, lo, other, true)
  let ur = clip_run(a, initial, hi, other + n, false)
  if l - ul < 32 || r - ur < 32 || ul + ur > 104 {
    return false
  }
  let passage = a[lo - l:hi + r].to_owned()
  clean_prose(passage) &&
  solo_run(a, passage) &&
  solo_run(secondary, passage) &&
  !initial.contains(passage[:])
}

///|
fn solo_run(text : String, passage : String) -> Bool {
  guard text.find(passage[:]) is Some(k) else { return false }
  text[k + 1:].find(passage[:]) is None
}

///|
/// Compare glyph origins, bearings, font sizes and baseline offsets,
/// allowing a uniform vertical shift but no horizontal drift or scaling.
pub fn constant_set(
  a : FixedArray[Double],
  b : FixedArray[Double],
  start : Int32,
  other : Int32,
  count : Int32,
  unit : Double,
  fixed : Bool,
) -> Bool {
  if a.length() % 8 != 0 ||
    b.length() % 8 != 0 ||
    start < 0 ||
    other < 0 ||
    count < 1 ||
    count > 512 ||
    start > a.length() / 8 - count ||
    other > b.length() / 8 - count ||
    !unit.is_finite() ||
    unit < 0.1 ||
    unit > 10.0 {
    return false
  }
  let y = b[other * 8 + 1] - a[start * 8 + 1]
  if !y.is_finite() || y.abs() * unit > (if fixed { 0.035 } else { 180.0 }) {
    return false
  }
  for n = 0; n < count; n = n + 1 {
    for j = 0; j < 8; j = j + 1 {
      let v = a[(start + n) * 8 + j]
      let w = b[(other + n) * 8 + j]
      let dy = if j == 1 || j == 3 { y } else { 0.0 }
      if !v.is_finite() ||
        !w.is_finite() ||
        v.abs() > 1000000.0 ||
        (v + dy - w).abs() * unit > 0.035 {
        return false
      }
    }
  }
  true
}

///|
/// An equation can contain a painted sign that never appeared in the
/// PDF text layer. Compare rasterized crops, with annotations disabled.
/// The sign in the otherwise unexplained left margin must be separated
/// from the letters and have visible ink in both dimensions. Blank space,
/// very small marks and changes to any of the pixels are not evidence.
pub fn unlisted_sign(
  a : FixedArray[Int32],
  b : FixedArray[Int32],
  width : Int32,
  height : Int32,
  margin : Int32,
) -> Bool {
  if width < 28 ||
    width > 384 ||
    height < 24 ||
    height > 200 ||
    margin < 15 ||
    margin > width - 10 ||
    a.length() != width * height ||
    b.length() != a.length() {
    return false
  }
  let mut left = width
  let mut right = 0
  let mut top = height
  let mut bottom = 0
  let mut extra = 0
  let mut main = 0
  for y = 0; y < height; y = y + 1 {
    for x = 0; x < width; x = x + 1 {
      let v = a[y * width + x]
      if v != b[y * width + x] {
        return false
      }
      if v == 0 {
        continue
      }
      if v != 1 || x == 0 || y == 0 || y == height - 1 || x == width - 1 {
        return false
      }
      if x < margin {
        if x < left {
          left = x
        }
        if x > right {
          right = x
        }
        if y < top {
          top = y
        }
        if y > bottom {
          bottom = y
        }
        extra += 1
      } else {
        main += 1
      }
    }
  }
  if extra < 28 ||
    main < 28 ||
    right - left < 7 ||
    bottom - top < 7 ||
    top < 2 ||
    bottom > height - 3 ||
    left < 2 ||
    right > margin - 3 {
    return false
  }
  let w = right - left + 1
  let h = bottom - top + 1
  w * 3 >= h * 2 &&
  h * 3 >= w * 2 &&
  extra * 100 >= w * h * 6 &&
  extra * 100 <= w * h * 86
}
