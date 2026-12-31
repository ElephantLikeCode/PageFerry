///|
/// A bounded reading aid. These strings must never feed the location rules:
/// word boundaries here are for display, not a definition of equivalence.
#derive(Debug, Eq, ToJson)
pub struct ExcerptPiece {
  lead : String
  marked : String
  tail : String
}

///|
#derive(Debug, Eq, ToJson)
pub struct ExcerptPair {
  original : ExcerptPiece
  revised : ExcerptPiece
}

///|
#derive(Debug, Eq, ToJson)
pub struct LocalEdits {
  earlier : ExcerptPair?
  later : ExcerptPair?
  title : ExcerptPair?
  quote : String
}

///|
/// Keep punctuation attached to western words, including the decimal part
/// of a number. Walk scalar values rather than cutting UTF-16 surrogate pairs.
/// Han characters can be compared even when the line has no spaces.
fn reading_parts(s : String, backwards : Bool) -> Array[String] {
  let out = []
  let mut offset = 0
  let mut start = 0
  for c in s {
    let n = c.to_int()
    let next = offset + (if n > 65535 { 2 } else { 1 })
    if n
      is (32
      | 0x3000..<=0x303f
      | 0x3400..<=0x9fff
      | 0xf900..<=0xfaff
      | 0x20000..<=0x2ffff) {
      if start < offset {
        out.push(s[start:offset].to_owned())
      }
      out.push(c.to_string())
      start = next
    }
    offset = next
  }
  if start < offset {
    out.push(s[start:offset].to_owned())
  }
  if backwards {
    return Array::makei(out.length(), i => out[out.length() - i - 1])
  }
  out
}

///|
fn part_text(
  tokens : Array[String],
  lo : Int32,
  hi : Int32,
  backwards : Bool,
) -> String {
  let buffer = StringBuilder()
  for i in lo..<hi {
    buffer.write_string(tokens[if backwards { hi - 1 - (i - lo) } else { i }])
  }
  buffer.to_string()
}

///|
/// Keep the first differing phrase next to the quotation and expose
/// omissions. An empty change on one side means insertion on the other.
fn reading_piece(
  tokens : Array[String],
  same : Int32,
  stop : Int32,
  backwards : Bool,
) -> ExcerptPiece {
  let lo = (same - 19).max(0)
  let hi = (stop + 19).min(tokens.length())
  let edge = if lo != 0 { "…" } else { "" }
  let leg = if hi < tokens.length() { "…" } else { "" }
  let before = part_text(tokens, lo, same, backwards)
  let after = part_text(tokens, stop, hi, backwards)
  let end = (same + 23).min(stop)
  let focus = part_text(tokens, same, end, backwards)
  let more = if end < stop { "…" } else { "" }
  if backwards {
    { lead: leg + after, marked: more + focus, tail: before + edge, }
  } else {
    { lead: edge + before, marked: focus + more, tail: after + leg, }
  }
}

///|
/// Stop at the closest shared run of three words or the complete common
/// remainder. A one-token coincidence in a long rewrite is a poor anchor.
fn reading_sync(
  a : Array[String],
  i : Int32,
  b : Array[String],
  j : Int32,
) -> Bool {
  let mut n = 0
  let mut words = 0
  while n < 9 && n + i < a.length() && n + j < b.length() {
    if a[n + i] != b[n + j] {
      return false
    }
    if a[n + i] != " " {
      words += 1
    }
    n += 1
    if words == 3 {
      return true
    }
  }
  i + n == a.length() && j + n == b.length()
}

///|
/// The first visible difference travelling away from the selection.
/// No alignment is attempted on unbounded or control-laden input.
pub fn excerpt_change(
  old : String,
  revised : String,
  backwards : Bool,
) -> ExcerptPair? {
  if old == revised || old.length() > 18000 || revised.length() > 18000 {
    return None
  }
  guard folded(old[:], false) is Some(s) else { return None }
  guard folded(revised[:], false) is Some(t) else { return None }
  if s == t {
    return None
  }
  let a = reading_parts(s, backwards)
  let b = reading_parts(t, backwards)
  let mut p = 0
  while p < a.length() && p < b.length() && a[p] == b[p] {
    p += 1
  }
  let mut u = a.length()
  let mut v = b.length()
  let mut done = false
  for delta in 1..<=48 {
    if done {
      break
    }
    for left in 0..<=delta {
      let i = p + left
      let j = p + delta - left
      if i <= a.length() && j <= b.length() && reading_sync(a, i, b, j) {
        u = i
        v = j
        done = true
        break
      }
    }
  }
  Some({
    original: reading_piece(a, p, u, backwards),
    revised: reading_piece(b, p, v, backwards),
  })
}

///|
/// Present both a changed title and a local qualifier when both exist.
/// Do not use a changed record, a different selection, an ambiguous hit
/// or a warning about a duplicate as a side-by-side abstract comparison.
pub fn review_edits(a : Cover, b : Cover, unique~ : Bool) -> LocalEdits? {
  if !unique {
    return None
  }
  guard a.passage() is Some(x) else { return None }
  guard b.passage() is Some(y) else { return None }
  if x.heading != y.heading ||
    x.quote != y.quote ||
    !matching_record(x.stamp, y.stamp) {
    return None
  }
  let earlier = if changed_near(x.left, y.left, true) {
    excerpt_change(x.left, y.left, true)
  } else {
    None
  }
  let later = if changed_near(x.right, y.right, false) {
    excerpt_change(x.right, y.right, false)
  } else {
    None
  }
  if earlier is None && later is None {
    return None
  }
  let title = if x.title != y.title {
    excerpt_change(x.printed_title, y.printed_title, false)
  } else {
    None
  }
  Some({ earlier, later, title, quote: x.quote, })
}
