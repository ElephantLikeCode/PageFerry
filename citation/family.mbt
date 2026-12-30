///|
/// An intact spelling, a stem and an inflection are different claims.
/// In particular this fallback must never cache a positive answer for
/// SpellingBook::attests. Spend a full scan on every new question.
fn SpellingBook::has_lexeme(self : SpellingBook, term : String) -> Bool {
  let key = "#" + term
  if self.known.get(key) is Some(answer) {
    return answer
  }
  if self.credit < self.units || self.known.length() >= 512 {
    return false
  }
  self.credit -= self.units
  let answer = self.raw.any(page => simple_copy(page, term))
  self.known[key] = answer
  answer
}

///|
/// Only a productive suffix exactly at the physical line end. Require
/// the same unbroken stem and the same *different* printed inflection
/// in both books, plus a literal complete word at the other location.
/// The split edition must contain no contrary literal compound.
fn SpellingBook::related(
  self : SpellingBook,
  other : SpellingBook,
  stem : String,
  suffix : String,
) -> Bool {
  if stem.length() < 6 ||
    stem.length() > 19 ||
    !plain_half(stem) ||
    ambiguous_prefix(stem) ||
    !plain_half(suffix) {
    return false
  }
  match suffix {
    "ment" | "ments" | "ing" | "ings" | "ed" | "able" | "ers" | "ness" => ()
    _ => return false
  }
  if !other.attests(stem, suffix) ||
    !self.has_lexeme(stem) ||
    !other.has_lexeme(stem) {
    return false
  }
  let past = if stem.has_suffix("e") { "d" } else { "ed" }
  let mut found = false
  for ending in [past, "s", "ing"] {
    let sibling = stem + ending
    if ending != suffix && self.has_lexeme(sibling) && other.has_lexeme(sibling) {
      found = true
      break
    }
  }
  if !found || self.credit < self.units {
    return false
  }
  self.credit -= self.units
  for raw in self.raw {
    let s = raw.to_lower()
    for dash in ["-", "‐", "‑", "−", "–", "—", "\u{00ad}"] {
      if s.contains((stem + dash + suffix)[:]) {
        return false
      }
    }
  }
  true
}

///|
/// Return 0 for independently attested cuts only, 1 for one related
/// form, and None if any cut has uncertain geometry or spelling.
fn ReflowPage::family_cuts(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
  peer : ReflowPage,
  origin : Int32,
  grid : FixedArray[Double],
) -> Int32? {
  if grid.length() != self.page.text.length() * 8 {
    return None
  }
  let mut count = 0
  let mut related = 0
  for (offset, raw) in self.breaks {
    if offset < lo - 144 {
      continue
    }
    if offset >= hi + 144 {
      break
    }
    count += 1
    if count > 6 {
      return None
    }
    guard self.page.continuation(raw, grid, true) is Some((l, r)) else {
      return None
    }
    if self.book.attests(l, r) && peer.book.attests(l, r) {
      continue
    }
    if related > 0 || offset - l.length() < lo || offset + r.length() > hi {
      return None
    }
    guard peer.word_at(origin + offset - lo) is Some((word, literal)) else {
      return None
    }
    if literal != word || word != l + r || !self.book.related(peer.book, l, r) {
      return None
    }
    related += 1
  }
  Some(related)
}

///|
/// Strict alternative when exactly one selected word has no other
/// unbroken copy in the split edition. Double the context on both
/// sides and require unique round trips on both the small and large
/// frames. Do not use this for an ambiguous or invented location.
pub fn ReflowPage::family_wrap(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  target : ReflowPage,
  start : Int32,
  end : Int32,
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> Bool {
  guard self.interval(first, last) is Some((lo, hi)) else { return false }
  guard target.interval(start, end) is Some((a, b)) else { return false }
  if hi - lo < 32 || hi - lo != b - a {
    return false
  }
  guard self.frame(lo, hi, 144) is Some(key) else { return false }
  if target.frame(a, b, 144) != Some(key) ||
    !clean_prose(key) ||
    !clean_prose(key[:144].to_owned()) ||
    !clean_prose(key[key.length() - 144:].to_owned()) ||
    self.book.folded.classify(key) != Unique ||
    target.book.folded.classify(key) != Unique ||
    self.suggest(first, last, target) != Some((start, end)) ||
    target.suggest(start, end, self) != Some((first, last)) {
    return false
  }
  guard self.family_cuts(lo, hi, target, a, before) is Some(x) else {
    return false
  }
  guard target.family_cuts(a, b, self, lo, after) is Some(y) else {
    return false
  }
  x + y == 1
}
