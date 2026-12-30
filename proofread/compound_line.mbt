///|
/// The same *printed* hyphen occurs in both whole tokens. A line break
/// immediately after it occurs on just one side. The strings are for
/// display. They must never be used as replacement text or PDF offsets.
pub struct CompoundLine {
  head : String
  tail : String
  old_wrapped : Bool
}

///|
/// Read two literal selections. Whitespace, case, the kind of dash and
/// every letter matter. This is not a spelling rule or an assertion that
/// the two highlighted passages have the same meaning or location.
pub fn compound_line(old : String, revised : String) -> CompoundLine? {
  if old.length() < 5 ||
    old.length() > 50 ||
    revised.length() < 5 ||
    revised.length() > 50 ||
    (old.length() - revised.length()).abs() != 1 {
    return None
  }
  let old_wrapped = old.length() > revised.length()
  let (flat, printed) = if old_wrapped {
    (revised, old)
  } else {
    (old, revised)
  }
  let mut edge = -1
  for i in 0..<flat.length() {
    match flat[i].to_int() {
      65..<=90 | 97..<=122 => ()
      45 | 0x2010 if edge < 0 => edge = i + 1
      _ => return None
    }
  }
  if edge < 3 ||
    edge > 25 ||
    flat.length() - edge < 2 ||
    flat.length() - edge > 24 ||
    printed[edge] != '\n' ||
    flat[:edge] != printed[:edge] ||
    flat[edge:] != printed[edge + 1:] {
    return None
  }
  Some({
    head: flat[:edge].to_owned(),
    tail: flat[edge:].to_owned(),
    old_wrapped,
  })
}

///|
/// Supply a pair in source, target order, marking the physical line end.
pub fn CompoundLine::display(self : CompoundLine) -> (String, String) {
  let flat = self.head + self.tail
  let split = self.head + "↵" + self.tail
  if self.old_wrapped {
    (split, flat)
  } else {
    (flat, split)
  }
}

///|
/// For an alternative ending on the same glyph, check whether a shorter
/// target is exactly the second line of the longer one. The caller still
/// has to check both page numbers, the endpoints and the actual PDF.
pub fn CompoundLine::selects_tail(self : CompoundLine, short : String) -> Bool {
  !self.old_wrapped && self.tail == short
}
