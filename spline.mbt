///|
/// Compare a cubic stroke with the digitizer samples, in page points.
/// A path from an unfinished, sync-flushed stream is accepted only for
/// the supported one-point solid nib, with a second numerical witness.
/// Every knot must occur in the sampled sequence in writing order.
fn within_segment(
  x : Double,
  y : Double,
  ax : Double,
  ay : Double,
  bx : Double,
  by : Double,
) -> Bool {
  let dx = bx - ax
  let dy = by - ay
  let d2 = dx * dx + dy * dy
  let dot = (x - ax) * dx + (y - ay) * dy
  let t = if d2 < 0.00000001 || dot <= 0.0 {
    0.0
  } else if dot >= d2 {
    1.0
  } else {
    dot / d2
  }
  let u = x - ax - t * dx
  let v = y - ay - t * dy
  u * u + v * v <= 1.12890625
}

///|
fn close_to_segment_set(
  x : Double,
  y : Double,
  line : FixedArray[Double],
  start : Int32,
  stop : Int32,
) -> Bool {
  for i = start; i < stop; i = i + 2 {
    if within_segment(x, y, line[i], line[i + 1], line[i + 2], line[i + 3]) {
      return true
    }
  }
  false
}

///|
pub fn spline_trace(
  samples : FixedArray[Double],
  curve : FixedArray[Double],
  rect : FixedArray[Double],
) -> Bool {
  let n = samples.length()
  let m = curve.length()
  if n < 4 ||
    n % 2 != 0 ||
    n > 250000 ||
    m < 8 ||
    (m - 2) % 6 != 0 ||
    (m - 2) / 6 > n / 2 - 1 ||
    rect.length() != 4 {
    return false
  }
  if !(rect[0] < rect[2] && rect[1] < rect[3]) {
    return false
  }
  for z in rect {
    if !(z.abs() <= 15000.0) {
      return false
    }
  }
  for i in 0..<m {
    let j = i % 2
    if !(curve[i] >= rect[j] - 0.001 && curve[i] <= rect[j + 2] + 0.001) {
      return false
    }
  }
  for i in 0..<n {
    let j = i % 2
    if !(samples[i] >= rect[j] - 0.001 && samples[i] <= rect[j + 2] + 0.001) {
      return false
    }
  }
  for j in 0..<2 {
    if (samples[j] - curve[j]).abs() > 0.001 ||
      (samples[n - 2 + j] - curve[m - 2 + j]).abs() > 0.001 {
      return false
    }
  }
  let poly : FixedArray[Double] = FixedArray::make(26, 0.0)
  let mut start = 0
  for c = 0; c < m - 2; c = c + 6 {
    let mut stop = start + 2
    if c + 8 == m {
      stop = n - 2
    } else {
      while stop < n &&
            stop <= start + 128 &&
            (
              (curve[c + 6] - samples[stop]).abs() > 0.001 ||
              (curve[c + 7] - samples[stop + 1]).abs() > 0.001
            ) {
        stop = stop + 2
      }
    }
    if stop >= n || stop <= start || stop > start + 128 {
      return false
    }
    // Bound both directions. A stroke may not skip a detour in the
    // samples, or take a detour unsupported by the digitizer.
    for j in 0..<13 {
      let t = j.to_double() / 12.0
      let s = 1.0 - t
      for k in 0..<2 {
        poly[2 * j + k] = s * s * s * curve[c + k] +
          3.0 * s * s * t * curve[c + 2 + k] +
          3.0 * s * t * t * curve[c + 4 + k] +
          t * t * t * curve[c + 6 + k]
      }
      if !close_to_segment_set(
          poly[2 * j],
          poly[2 * j + 1],
          samples,
          start,
          stop,
        ) {
        return false
      }
    }
    for i = start + 2; i < stop; i = i + 2 {
      if !close_to_segment_set(samples[i], samples[i + 1], poly, 0, 24) {
        return false
      }
    }
    start = stop
  }
  start == n - 2
}

///|
test "A display spline is bounded by sampled ink in both directions" {
  let box : FixedArray[Double] = [0.0, 0.0, 40.0, 40.0]
  let points : FixedArray[Double] = [
    3.0, 9.0, 6.0, 9.0, 9.0, 9.0, 12.0, 9.0, 15.0, 9.0,
  ]
  let line : FixedArray[Double] = [
    3.0, 9.0, 5.0, 9.0, 7.0, 9.0, 9.0, 9.0, 11.0, 9.0, 13.0, 9.0, 15.0, 9.0,
  ]
  inspect(spline_trace(points, line, box), content="true")
  line[3] = 19.0
  inspect(spline_trace(points, line, box), content="false")
  line[3] = 9.0
  points[3] = 19.0
  inspect(spline_trace(points, line, box), content="false")
  points[3] = 9.0
  line[6] = 9.25
  inspect(spline_trace(points, line, box), content="false")
  line[6] = 9.0
  box[2] = 14.0
  inspect(spline_trace(points, line, box), content="false")
  inspect(spline_trace([], [], box), content="false")
}
