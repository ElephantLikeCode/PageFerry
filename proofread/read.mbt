///|
/// Context on either side is separate from the selected text. Offsets
/// reflect UTF-16, as in PDF.js. This module has no write operation.
pub(all) struct Neighbourhood {
  before : String
  selected : String
  after : String
}

///|
/// A hint for a human reader, never permission to export a note.
#derive(Eq, Debug)
pub(all) enum Reading {
  Matching
  Earlier
  Later
  Both
  Selection
  Incomplete
  Uncertain
}

///|
pub(all) struct SideBySide {
  reading : Reading
  before : Int32
  after : Int32
  left : (String, String)?
  right : (String, String)?
}

///|
priv struct Piece {
  plain : String
  printed_breaks : Array[Int32]
  ambiguous : Array[Int32]
}

///|
fn lowercase(s : String, at : Int32) -> Bool {
  at >= 0 && at < s.length() && s[at].to_int() is (97..<=122)
}

///|
/// These prefixes have common independent hyphenated readings. In the
/// absence of an unambiguous spelling, ask the reader to open the page.
fn doubtful(text : String, at : Int32) -> Bool {
  let mut i = at
  while i > 0 && lowercase(text, i - 1) {
    i -= 1
  }
  if at - i < 2 ||
    (i > 0 && text[i - 1].to_int() is (45 | 48..<=57 | 65..<=90 | 0x2010)) {
    return true
  }
  match text[i:at].to_owned() {
    "re"
    | "co"
    | "non"
    | "ex"
    | "in"
    | "de"
    | "un"
    | "pre"
    | "post"
    | "anti"
    | "pro"
    | "semi"
    | "cross"
    | "self"
    | "multi"
    | "well"
    | "low"
    | "high"
    | "long"
    | "short"
    | "full"
    | "half" => true
    _ => false
  }
}

///|
/// Every space between words matters. Treat an ordinary line ending as
/// a space. For display comparison only, project lower-case words across
/// exactly one printed hyphen and a newline, retaining each cut offset.
fn project(s : String) -> Piece? {
  if s.length() > 1024 {
    return None
  }
  let out = StringBuilder()
  let mut n = 0
  let mut i = 0
  let mut gap = false
  let cuts = []
  let ambiguous = []
  while i < s.length() {
    let c = s[i].to_int()
    if c is (9 | 10 | 32) {
      if !gap {
        out.write_char(' ')
        n += 1
      }
      gap = true
    } else if c is (45 | 0x2010) &&
      i + 2 < s.length() &&
      s[i + 1].to_int() == 10 &&
      lowercase(s, i - 1) &&
      lowercase(s, i + 2) {
      if cuts.length() >= 12 {
        return None
      }
      if doubtful(s, i) {
        ambiguous.push(n)
      }
      cuts.push(n)
      i += 1
      gap = false
    } else {
      if c
        is (0..<=31
        | 0x7f..<=0x9f
        | 0xad
        | 0x061c
        | 0x200b..<=0x200f
        | 0x2028..<=0x202e
        | 0x2060..<=0x206f
        | 0xd800..<=0xdfff
        | 0xfeff
        | 0xfffd) {
        return None
      }
      out.write_string(s[i:i + 1].to_owned())
      n += 1
      gap = false
    }
    i += 1
  }
  Some({ plain: out.to_string(), printed_breaks: cuts, ambiguous, })
}

///|
fn overlap(a : String, b : String, left : Bool) -> Int32 {
  let mut n = 0
  while n < a.length() && n < b.length() {
    let x = if left { a.length() - n - 1 } else { n }
    let y = if left { b.length() - n - 1 } else { n }
    if a[x] != b[y] {
      break
    }
    n += 1
  }
  n
}

///|
/// Select the same boundary in both versions. Two independently cropped
/// windows can make an unchanged word look like an insertion or deletion.
fn unique(text : String, key : String) -> Int32? {
  guard text.find(key[:]) is Some(first) else { return None }
  if text[first + 1:].find(key[:]) is Some(_) {
    return None
  }
  Some(first)
}

///|
/// Only show a difference bracketed on the far side by shared text.
/// Missing context may suppress the preview, never the warning.
fn nearby(
  x : String,
  y : String,
  shared : Int32,
  left : Bool,
) -> (String, String)? {
  let a = if left { x.length() - shared } else { shared }
  let b = if left { y.length() - shared } else { shared }
  let span = 14
  let mut near = if shared > 22 { 22 } else { shared }
  while near < shared && near < 38 {
    let at = if left { a + near } else { a - near }
    if !lowercase(x, at) || !lowercase(x, at - 1) {
      break
    }
    near += 1
  }
  for d = 0; d <= 78; d = d + 1 {
    let from = if left { a - d - span } else { a + d }
    if from < 0 || from + span > x.length() {
      break
    }
    // Avoid starting or ending in the middle of a word when possible.
    if (left && lowercase(x, from - 1) && lowercase(x, from)) ||
      (!left && lowercase(x, from + span - 1) && lowercase(x, from + span)) {
      continue
    }
    let key = x[from:from + span].to_owned()
    guard unique(x, key) is Some(_) else { continue }
    guard unique(y, key) is Some(to) else { continue }
    if left {
      if to + span > b || b - to > 92 {
        continue
      }
      let right = if near < shared { "…" } else { "" }
      return Some(
        (
          "…" + x[from:a + near].to_owned() + right,
          "…" + y[to:b + near].to_owned() + right,
        ),
      )
    } else {
      if to < b || to - b > 78 {
        continue
      }
      let earlier = if near < shared { "…" } else { "" }
      return Some(
        (
          earlier + x[a - near:from + span].to_owned() + "…",
          earlier + y[b - near:to + span].to_owned() + "…",
        ),
      )
    }
  }
  None
}

///|
fn rejected(why : Reading) -> SideBySide {
  { reading: why, before: 0, after: 0, left: None, right: None, }
}

///|
/// At least 72 matching code units on each side. Differences beyond this
/// span remain outside the claim. Short margins and malformed input are
/// never classified as a complete match.
pub fn compare(a : Neighbourhood, b : Neighbourhood) -> SideBySide {
  guard project(a.selected) is Some(u) else { return rejected(Uncertain) }
  guard project(b.selected) is Some(v) else { return rejected(Uncertain) }
  if u.plain.length() < 3 || v.plain.length() < 3 {
    return rejected(Incomplete)
  }
  if u.plain != v.plain &&
    (u.ambiguous.length() > 0 || v.ambiguous.length() > 0) {
    return rejected(Uncertain)
  }
  if u.plain != v.plain {
    return rejected(Selection)
  }
  guard project(a.before) is Some(al) else { return rejected(Uncertain) }
  guard project(a.after) is Some(ar) else { return rejected(Uncertain) }
  guard project(b.before) is Some(bl) else { return rejected(Uncertain) }
  guard project(b.after) is Some(br) else { return rejected(Uncertain) }
  let k = 72
  let before = overlap(al.plain, bl.plain, true)
  let after = overlap(ar.plain, br.plain, false)
  let earlier = before < k &&
    before < al.plain.length() &&
    before < bl.plain.length()
  let later = after < k &&
    after < ar.plain.length() &&
    after < br.plain.length()
  let left = if earlier {
    nearby(al.plain, bl.plain, before, true)
  } else {
    None
  }
  let right = if later {
    nearby(ar.plain, br.plain, after, false)
  } else {
    None
  }
  let reading = match (earlier, later) {
    (true, true) => Both
    (true, _) => Earlier
    (_, true) => Later
    _ if before < k || after < k => Incomplete
    // A row must have evidence of a break difference. A matching passage
    // alone is insufficient to classify a note as a line-break review.
    _ => {
      let kept = fn(t : Piece, earlier : Bool) {
        let shift = if earlier { t.plain.length() } else { 0 }
        t.printed_breaks.map(c => c - shift).filter(c => c >= -k && c <= k)
      }
      // A nearby ambiguous spelling must not hide a real edit. Only
      // after checking for that edit do we disallow the shared action.
      let risky = fn(t : Piece, prior : Bool) {
        let shift = if prior { t.plain.length() } else { 0 }
        t.ambiguous.any(c => c - shift >= -k && c - shift <= k)
      }
      if u.ambiguous.length() > 0 ||
        v.ambiguous.length() > 0 ||
        risky(al, true) ||
        risky(bl, true) ||
        risky(ar, false) ||
        risky(br, false) ||
        (
          u.printed_breaks == v.printed_breaks &&
          kept(al, true) == kept(bl, true) &&
          kept(ar, false) == kept(br, false)
        ) {
        Uncertain
      } else {
        Matching
      }
    }
  }
  { reading, before, after, left, right, }
}
