///|
/// Preserve the dash. Suppress exactly the LF at a measured line end when
/// each side is a multi-letter fragment. Never consume an ordinary space,
/// a minus sign, an end outside the selected range, or a second column.
/// The caller has validated the complete row index and heading/body lane.
fn Cover::reading(d : Cover, lo : Int32, hi : Int32, trim : Bool) -> String? {
  let out = StringBuilder()
  let mut first = lo
  for i in 1..<d.rows.length() {
    let prev = d.rows[i - 1]
    let row = d.rows[i]
    let j = row.first
    if j + 2 > hi {
      break
    }
    if j - 4 < first || prev.first > j - 4 || d.limit(i) < j + 2 {
      continue
    }
    if d.raw[j - 1].to_int() != 10 ||
      !(d.raw[j - 2].to_int() is (45 | 0x2010)) ||
      !(d.raw[j - 3].to_int() is (97..<=122)) ||
      !(d.raw[j - 4].to_int() is (97..<=122)) ||
      !(d.raw[j].to_int() is (97..<=122)) ||
      !(d.raw[j + 1].to_int() is (97..<=122)) {
      continue
    }
    let em = prev.size
    let dy = prev.base - row.base
    if !valid_line(prev) ||
      !valid_line(row) ||
      dy < 0.8 * em ||
      dy > 2.0 * em ||
      (prev.size - row.size).abs() > 0.1 * em ||
      (prev.left - row.left).abs() > em ||
      prev.right - prev.left < 4.0 * em {
      continue
    }
    out.write_string(d.raw[first:j - 1].to_owned())
    first = j
  }
  if first == lo {
    return folded(d.raw[lo:hi], trim)
  }
  out.write_string(d.raw[first:hi].to_owned())
  folded(out.to_string()[:], trim)
}
