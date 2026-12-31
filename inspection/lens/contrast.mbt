///|
/// Compare two opaque sRGB renderings of the same crop, one RGBA byte
/// quadruple per pixel. The caller is responsible for registration,
/// including identical transforms, raster dimensions and render flags.
///
/// Changed pixels (at least one channel differing by `threshold` or
/// more) use the inverted blue scale. The rest of the image becomes a
/// faint neutral reference. The return value counts changed pixels.
/// An invalid buffer, non-opaque pixel or threshold outside 1..255
/// gives None and leaves `out` alone.
///
/// Use separate input and output buffers. For large crops call the
/// function on strips. Each call accepts 1 to 1,048,576 pixels.
/// The result shows all visible changes, including unrelated marks.
pub fn contrast(
  before : FixedArray[Byte],
  after : FixedArray[Byte],
  out : FixedArray[Byte],
  threshold : Int32,
) -> Int32? {
  let n = before.length()
  guard n > 0 &&
    n <= 4 * 1024 * 1024 &&
    n % 4 == 0 &&
    after.length() == n &&
    out.length() == n &&
    threshold >= 1 &&
    threshold <= 255 else {
    return None
  }
  for k in 0..<(n / 4) {
    let a = k * 4 + 3
    guard before[a] == 255 && after[a] == 255 else { return None }
  }
  let mut changed = 0
  for k in 0..<(n / 4) {
    let p = k * 4
    let red = before[p].to_int()
    let green = before[p + 1].to_int()
    let blue = before[p + 2].to_int()
    let light = (77 * red + 150 * green + 29 * blue + 128) / 256
    if (after[p].to_int() - red).abs() >= threshold ||
      (after[p + 1].to_int() - green).abs() >= threshold ||
      (after[p + 2].to_int() - blue).abs() >= threshold {
      changed += 1
      // Keep the shapes of letters visible even when a highlight
      // changes the colour of the entire glyph, including its ink.
      out[p] = (234 - (218 * light + 127) / 255).to_byte()
      out[p + 1] = (244 - (179 * light + 127) / 255).to_byte()
      out[p + 2] = (255 - (143 * light + 127) / 255).to_byte()
    } else {
      let grey = (164 + (91 * light + 127) / 255).to_byte()
      out[p] = grey
      out[p + 1] = grey
      out[p + 2] = grey
    }
    out[p + 3] = 255
  }
  Some(changed)
}
