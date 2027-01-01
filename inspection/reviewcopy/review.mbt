///|
/// Origin and reply are different editorial contexts. An explicit choice
/// may follow the original reviewer if a repeated quote has two destinations.
/// This module never enables unattended copying.
#derive(Eq, Debug)
pub enum ReviewRoute {
  Unclear
  OfferOriginal(Int32)
}

///|
fn same_wording(src : String, lhs : String, rhs : String) -> Bool {
  fn transcript(s : String) -> String {
    let buf = StringBuilder()
    for c in s {
      match c {
        ' ' | '\t' | '\n' | '\r' | '\u00a0' => continue
        '\u00ad'
        | '\u200b'..<='\u200f'
        | '\u202a'..<='\u202e'
        | '\u2060'..<='\u206f'
        | '\ufeff'
        | '\ufffd' => return ""
        _ => buf.write_char(c)
      }
    }
    buf.to_string()
  }
  if src.length() > 600 || lhs.length() > 600 || rhs.length() > 600 {
    return false
  }
  let q = transcript(src)
  if q.length() < 12 || q.length() > 320 {
    return false
  }
  let mut n = 0
  for c in q {
    match c {
      'a'..<='z' | 'A'..<='Z' | '\u3400'..<='\u9fff' => n += 1
      _ => ()
    }
  }
  n >= 8 && q == transcript(lhs) && q == transcript(rhs)
}

///|
/// Reviewer numbers 1..99 are positive in public reports, negative
/// in a response quoting the same reviewer. Zero stands for unknown.
/// Do not break ties by order, similarity, page displacement, or score.
pub fn route(
  previous : Int32,
  first : Int32,
  second : Int32,
  source : String,
  a : String,
  b : String,
) -> ReviewRoute {
  if previous < 1 || previous > 99 || !same_wording(source, a, b) {
    return Unclear
  }
  if first == previous && second == -previous {
    return OfferOriginal(0)
  }
  if second == previous && first == -previous {
    return OfferOriginal(1)
  }
  Unclear
}
