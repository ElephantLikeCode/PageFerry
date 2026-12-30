///|
/// One visible line ending whose reading is forced by the other printing.
/// `offset` counts UTF-16 units from the start of the original input
/// (`earlier` when in_earlier is true, `revised` otherwise). Left and
/// right are adjacent runs of lowercase letters, not dictionary guesses.
#derive(Eq, Debug)
pub struct BreakHint {
  in_earlier : Bool
  offset : Int32
  retain : Bool
  left : String
  right : String
}

///|
fn PageProjection::break_hint(
  self : PageProjection,
  at : Int32,
  in_earlier : Bool,
  retain : Bool,
) -> BreakHint {
  let mut left = at
  let mut right = at + 1
  while lowercase(self.text, left - 1) {
    left -= 1
  }
  while lowercase(self.text, right) {
    right += 1
  }
  {
    in_earlier,
    offset: self.origin[at],
    retain,
    left: self.text[left:at].to_owned(),
    right: self.text[at + 1:right].to_owned(),
  }
}

///|
/// Explain an entire old and new extract. Avoid claiming that every
/// line-final hyphen joins a word. Mark it only when one printing has a
/// verified break and the other fixes the spelling or has no dash. When
/// both break in the same place or either excerpt contains an edit, make
/// no inference there. An empty result is never evidence of equivalence.
pub fn explain_compounds(
  earlier : String,
  revised : String,
) -> Array[BreakHint] {
  if earlier.length() > 4096 ||
    revised.length() > 4096 ||
    !can_read(earlier, false) ||
    !can_read(revised, false) {
    return []
  }
  let a = project_lines(earlier)
  let b = project_lines(revised)
  let ca = FixedArray::makei(a.dashes.length(), i => a.dashes[i])
  let cb = FixedArray::makei(b.dashes.length(), i => b.dashes[i])
  let hits = locate_mixed(b.text, cb, a.text, ca, "", "")
  if hits.length() != 5 || hits[0] != 0 || hits[1] != b.text.length() {
    return []
  }
  guard line_index(a.text, ca) is Some(x) else { return [] }
  guard line_index(b.text, cb) is Some(y) else { return [] }
  if x.gap.length() != y.gap.length() {
    return []
  }
  let out = []
  for i, first in x.gap {
    let second = y.gap[i]
    if first < 0 && second >= 0 {
      out.push(a.break_hint(x.position[i] - 1, true, second > 0))
    } else if second < 0 && first >= 0 {
      out.push(b.break_hint(y.position[i] - 1, false, first > 0))
    }
  }
  out
}
