///|
/// Evidence for a changed field in a form that occurs on many pages.
/// The adapter has already checked the unique page title on both sides,
/// two independent unchanged passages, and reversible PDF glyphs.
/// Only a review suggestion can be returned. In particular, an insertion
/// before the old quote ("not", "不") belongs to the proposed range.
#derive(FromJson)
pub(all) struct FieldPair {
  before : Array[String]
  after : Array[String]
  witnesses : Array[Int32]
}

///|
fn unique_endpoints(
  book : Array[String],
  left : String,
  right : String,
) -> Bool {
  let mut lhs = 0
  let mut rhs = 0
  for line in book {
    if line[:].has_prefix(left[:]) {
      lhs += 1
    }
    if line[:].has_suffix(right[:]) {
      rhs += 1
    }
    if lhs > 1 || rhs > 1 {
      return false
    }
  }
  lhs == 1 && rhs == 1
}

///|
/// Offsets are relative to the normalized line. An empty result is a
/// veto. No result from this routine is an identity or a safe batch.
pub fn edited_box(
  pair : FieldPair,
  i : Int32,
  start : Int32,
  end : Int32,
) -> Array[Int32] {
  let a = pair.before
  let b = pair.after
  let n = a.length().min(b.length())
  if n < 6 ||
    i < 2 ||
    i >= n - 1 ||
    a[0].length() < 6 ||
    a[0].length() > 100 ||
    a[0] != b[0] ||
    a[i] == b[i] ||
    a[i - 1] != b[i - 1] ||
    a[i + 1] != b[i + 1] ||
    a[i - 1].length() < 3 ||
    a[i + 1].length() < 3 ||
    a[i - 1].length() + a[i + 1].length() < 14 {
    return []
  }
  let mut first = -1
  let mut last = -1
  for k in pair.witnesses {
    if k < 1 || k >= n || k == i || a[k] != b[k] || a[k].length() < 14 {
      return []
    }
    if first < 0 || first > k {
      first = k
    }
    last = last.max(k)
  }
  if first < 1 || last - first < 2 || a[first] == a[last] {
    return []
  }
  let x = a[i]
  let y = b[i]
  if start < 8 ||
    end <= start ||
    end > x.length() - 8 ||
    x.length() > 256 ||
    y.length() > 256 ||
    end - start > 108 {
    return []
  }
  let stop = y.length() - (x.length() - end)
  if stop <= start ||
    stop - start > 108 ||
    x[:start] != y[:start] ||
    x[end:] != y[stop:] {
    return []
  }
  let left = x[:start].to_owned()
  let right = x[end:].to_owned()
  if !unique_endpoints(a, left, right) || !unique_endpoints(b, left, right) {
    return []
  }
  [start, stop]
}
