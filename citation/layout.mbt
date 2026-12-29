///|
/// The required comparison depends on what changed in the heading.
/// No plan establishes an automatic transfer by itself.
#derive(Eq)
pub(all) enum PrintPlan {
  CompareRange(Int32, Int32)
  CompareType
}

///|
/// Identify the changed line and prove that each selection starts at
/// the same distance below it. "ligature_equivalent" must be a positive,
/// narrow equivalence, never general case folding or NFKC equality.
pub fn print_plan(
  old : String,
  next : String,
  page : Int32,
  line : Int32,
  old_count : Int32,
  new_count : Int32,
  old_start : Int32,
  new_start : Int32,
  old_break : Int32,
  new_break : Int32,
  ligature_equivalent : Bool,
) -> PrintPlan? {
  if line < 0 ||
    line > 2 ||
    page < 0 ||
    page >= old_count ||
    page >= new_count ||
    old_start < 0 ||
    new_start < 0 ||
    old_break <= 0 ||
    new_break <= 0 ||
    old_start - old_break != new_start - new_break ||
    old_start - old_break < 96 ||
    old == next {
    return None
  }
  match (imprint(old), imprint(next)) {
    (Some(a), Some(b)) =>
      if line == 0 && page == 0 && renumbered_range(a, b, old_count, new_count) {
        Some(CompareRange(a.first, b.first))
      } else {
        None
      }
    _ =>
      if ligature_equivalent && old_start == new_start && old_count == new_count {
        Some(CompareType)
      } else {
        None
      }
  }
}

///|
/// A shared PDF box for two normalized units is ambiguous under rounding.
/// Only consider preserving the original edge at a known f-ligature.
pub fn ligature_ending(text : String, start : Int32, end : Int32) -> Bool {
  if start < 12 || end > text.length() - 12 || end - start < 2 {
    return false
  }
  let last = text[end - 1].to_int()
  if last is (0xFB00..<=0xFB04) {
    return true
  }
  text[end - 2].to_int() is (70 | 102) &&
  last is (70 | 73 | 76 | 102 | 105 | 108)
}

///|
fn equal_grid(
  a : FixedArray[Double],
  i : Int32,
  b : FixedArray[Double],
  j : Int32,
  count : Int32,
) -> Bool {
  for k in 0..<(count * 8) {
    let v = a[i * 8 + k]
    if !v.is_finite() || v != b[j * 8 + k] {
      return false
    }
  }
  true
}

///|
/// Verify that the two normalized characters share their final glyph,
/// and that the complete local grids on the old and new sheets agree.
/// Use raw displayed text (including whitespace) for both windows.
pub fn shared_boundary(
  a : FixedArray[Double],
  start : Int32,
  end : Int32,
  b : FixedArray[Double],
  next : Int32,
  stop : Int32,
  before : String,
  after : String,
) -> Bool {
  if a.length() % 8 != 0 ||
    b.length() % 8 != 0 ||
    start < 12 ||
    next < 12 ||
    end > a.length() / 8 - 12 ||
    stop > b.length() / 8 - 12 ||
    end - start < 2 ||
    stop - next != end - start ||
    before == "" ||
    before != after {
    return false
  }
  equal_grid(a, end - 2, a, end - 1, 1) &&
  equal_grid(a, start - 12, b, next - 12, end - start + 24)
}

///|
/// A preserved edge may differ by less than 0.015 pt horizontally or
/// 1 pt vertically. Re-select both spans from the original quad as well.
pub fn close_quad(
  original : FixedArray[Double],
  computed : FixedArray[Double],
) -> Bool {
  if original.length() != 8 || computed.length() != 8 {
    return false
  }
  for i in 0..<8 {
    let d = (computed[i] - original[i]).abs()
    let limit = if i % 2 == 0 { 0.015 } else { 1.0 }
    if !d.is_finite() || d >= limit {
      return false
    }
  }
  true
}
