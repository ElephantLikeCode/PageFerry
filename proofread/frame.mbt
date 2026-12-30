///|
/// Printed delimiters can survive in the page drawing even if their
/// character map is missing. A sign, a digit or a letter cannot be
/// substituted for a broken mapping.
fn tall_delimiter(code : Int32) -> Bool {
  code is (40 | 41 | 91 | 93 | 123 | 125 | 0x2308..<=0x230b | 0x27e6..<=0x27e9)
}

///|
fn frame_glyphs_match(
  first : String,
  second : String,
  a : FixedArray[Double],
  b : FixedArray[Double],
  box : FixedArray[Double],
) -> Bool {
  let n = first.length()
  if n < 3 ||
    n > 64 ||
    second.length() != n ||
    a.length() != n * 8 ||
    b.length() != n * 8 ||
    box.length() != 8 {
    return false
  }
  for z in box {
    if !z.is_finite() || z.abs() > 1000000.0 {
      return false
    }
  }
  let x = box[0]
  let top = box[1]
  let right = box[2]
  let bottom = box[5]
  let h = top - bottom
  if h < 5.0 ||
    h > 60.0 ||
    right - x < 5.0 ||
    right - x > 480.0 ||
    (box[4] - x).abs() > 0.04 ||
    (box[3] - top).abs() > 0.04 ||
    (box[6] - right).abs() > 0.04 ||
    (box[7] - bottom).abs() > 0.04 {
    return false
  }
  let mut lost = 0
  let mut visible = 0
  let mut previous_right = x
  let mut tallest = 0.0
  for i in 0..<n {
    let u = first[i].to_int()
    let v = second[i].to_int()
    for ch in [u, v] {
      if ch
        is (0..<=32
        | 127..<=160
        | 0x061c
        | 0x200b..<=0x200f
        | 0x2028..<=0x202e
        | 0x2060..<=0x206f
        | 0xd800..<=0xdfff
        | 0xfeff) {
        return false
      }
    }
    if u == 0xfffd || v == 0xfffd {
      if !((u == 0xfffd && tall_delimiter(v)) ||
        (v == 0xfffd && tall_delimiter(u))) {
        return false
      }
      lost += 1
    } else if u != v {
      return false
    } else if u
      is (48..<=57 | 65..<=90 | 97..<=122 | 0x0370..<=0x03ff | 0x4e00..<=0x9fff) {
      visible += 1
    }
    // Do not require identical font ascender and descender metadata.
    // Font substitutions can change these when the origin stays put.
    let off = 8 * i
    for j in 0..<8 {
      let r = a[off + j]
      let s = b[off + j]
      if !r.is_finite() ||
        !s.is_finite() ||
        r.abs() > 1000000.0 ||
        s.abs() > 1000000.0 ||
        (j < 6 && (r - s).abs() > 0.04) {
        return false
      }
    }
    for g in [a, b] {
      let size = g[off + 5]
      if size < 3.0 ||
        size > 48.0 ||
        g[off + 4].abs() > 0.02 ||
        (g[off + 3] - g[off + 1]).abs() > 0.02 ||
        g[off + 6] < 0.2 ||
        g[off + 6] > 1.6 ||
        g[off + 7] < -0.8 ||
        g[off + 7] > 0.1 ||
        g[off] < x - 0.08 ||
        g[off + 2] > right + 0.08 ||
        g[off + 2] <= g[off] ||
        g[off + 2] - g[off] > 2.0 * size ||
        g[off + 1] < bottom ||
        g[off + 1] > top ||
        g[off] < previous_right - size * 0.25 ||
        g[off] - previous_right > size ||
        (i == 0 && (g[off] - x).abs() > size * 0.20) ||
        (i + 1 == n && (g[off + 2] - right).abs() > size * 0.20) {
        return false
      }
      if size > tallest {
        tallest = size
      }
    }
    previous_right = a[off + 2]
  }
  visible >= 2 && lost <= 1 && h <= tallest * 3.0 && h >= tallest * 0.65
}

///|
/// Check ink in both directions. Rasterization jitter can move an edge by
/// one device pixel. One completely missing dot must still fail.
fn ink_covered(
  pixels : FixedArray[Int32],
  other : FixedArray[Int32],
  w : Int32,
  h : Int32,
) -> Bool {
  let mut dark = 0
  let mut paper = 0
  for i in 0..<pixels.length() {
    let p = pixels[i]
    if p < 0 || p > 255 {
      return false
    }
    if p >= 245 {
      paper += 1
    }
    if p > 165 {
      continue
    }
    dark += 1
    if other[i] <= p + 40 {
      continue
    }
    let x = i % w
    let y = i / w
    let mut close = false
    for dy in 0..<3 {
      let row = y + dy - 1
      if row < 0 || row >= h {
        continue
      }
      for dx in 0..<3 {
        let col = x + dx - 1
        if col >= 0 && col < w && other[row * w + col] <= p + 40 {
          close = true
          break
        }
      }
      if close {
        break
      }
    }
    if !close {
      return false
    }
  }
  dark >= 20 && paper >= 64
}

///|
/// Test whether an old single rectangle is worth previewing on the same
/// page. Pass selected BMP glyphs (U+FFFD for a lost code), both slices
/// of the eight-value grid, PDF quad points in Z order and two aligned
/// grayscale crops in row-major order. Zero is black. The caller must
/// verify both selections by reading the box back on the complete pages.
/// This is only a visual comparison aid. It cannot approve a transfer.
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
  if w < 8 ||
    w > 2800 ||
    h < 8 ||
    h > 440 ||
    w * h > 720000 ||
    old_pixels.length() != w * h ||
    new_pixels.length() != w * h {
    return false
  }
  frame_glyphs_match(before, after, old_grid, new_grid, box) &&
  ink_covered(old_pixels, new_pixels, w, h) &&
  ink_covered(new_pixels, old_pixels, w, h)
}
