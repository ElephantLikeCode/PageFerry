///|
/// An unchanged sentence frame is required. If several amounts were revised,
/// point to a single labelled slot only when the prior amount disappears and
/// no two amounts move into each other's slots. Do not draft a replacement.
fn split_amounts(t : String) -> Array[String] {
  if t.length() > 1024 {
    return []
  }
  let a : Array[String] = []
  for k in t.split("|") {
    if k.length() == 0 || k.length() > 64 || a.length() >= 16 {
      return []
    }
    a.push(k.to_owned())
  }
  a
}

///|
fn kind(s : String) -> String {
  let b = StringBuilder()
  let mut digit = false
  for c in s {
    match c {
      '0'..<='9' | '.' | ',' =>
        if !digit {
          digit = true
          b.write_char('#')
        }
      _ => {
        digit = false
        b.write_char(c)
      }
    }
  }
  b.to_string()
}

///|
pub fn reference(
  note : String,
  old : String,
  fresh : String,
  before : String,
  after : String,
  frame : String,
  new_frame : String,
) -> Int32? {
  if frame.length() < 12 ||
    frame.length() > 1200 ||
    frame != new_frame ||
    before != after {
    return None
  }
  let src = split_amounts(old)
  let dst = split_amounts(fresh)
  let values = split_amounts(note)
  if values.length() != 1 ||
    src.length() < 2 ||
    src.length() != dst.length() ||
    src.length() != before.length() {
    return None
  }
  let mut at = -1
  let mut changed = 0
  for i, x in src {
    if before[i] != 'L' && before[i] != 'R' {
      return None
    }
    let y = dst[i]
    if x == y {
      if x == note {
        return None
      }
      continue
    }
    if kind(x) != kind(y) {
      return None
    }
    if x == note {
      at = i
    }
    changed += 1
    // A repeated new value, an old value still present, or a slot
    // permutation prevents a unique assignment even with identical words.
    for j in 0..<src.length() {
      if src[j] == y || dst[j] == x || (i != j && (src[j] == x || dst[j] == y)) {
        return None
      }
    }
  }
  if at < 0 || changed < 2 {
    return None
  }
  Some(at)
}
