///|
/// Keep the original spelling evidence separate from a search projection.
/// An occurrence of "re-\nlease" in that projection is never evidence
/// for an unbroken occurrence of "release" in the actual document.
struct SpellingBook {
  raw : FixedArray[String]
  folded : PassageIndex
  known : Map[String, Bool]
  units : Int32
  mut credit : Int32
}

///|
fn lower_at(s : String, i : Int32) -> Bool {
  i >= 0 && i < s.length() && s[i].to_int() is (97..<=122)
}

///|
fn line_dash(s : String, i : Int32) -> Bool {
  i >= 1 &&
  i + 2 < s.length() &&
  s[i].to_int() is (45 | 0x2010) &&
  s[i + 1].to_int() == 10 &&
  lower_at(s, i - 1) &&
  lower_at(s, i + 2)
}

///|
/// Deliberately permissive for counting repeats. No inference about
/// geometry or spelling follows from finding a single copy.
fn join_for_count(s : String) -> String {
  let joined = StringBuilder()
  let mut at = 0
  for i in 1..<s.length() {
    if line_dash(s, i) {
      joined.write_string(s[at:i].to_owned())
      at = i + 2
    }
  }
  joined.write_string(s[at:].to_owned())
  printed_words(expand_type(joined.to_string()))
}

///|
/// Construct once on demand, after a candidate has passed the host's
/// PDF guards. The budget accounts for complete document traversals.
/// A failed allocation check or exhausted budget never proves a match.
pub fn SpellingBook::new(
  pages : FixedArray[String],
  budget~ : Int32 = 48000000,
) -> SpellingBook? {
  if pages.length() == 0 || pages.length() > 1200 || budget <= 0 {
    return None
  }
  let mut n = 0
  for page in pages {
    if page.length() > 3000000 - n || page.length() > budget - n {
      return None
    }
    n += page.length()
  }
  if n == 0 {
    return None
  }
  let cleaned = FixedArray::makei(pages.length(), i => join_for_count(pages[i]))
  Some({
    raw: pages.copy(),
    folded: PassageIndex::new(cleaned, budget~),
    known: {},
    units: n,
    credit: budget - n,
  })
}

///|
/// Only unambiguous boundaries count. A dash, other alphabet, digit,
/// combining mark, quote inside a name or an underscore is not a fence.
fn isolated(s : String, i : Int32) -> Bool {
  i < 0 ||
  i >= s.length() ||
  s[i].to_int()
  is (9
  | 10
  | 12
  | 13
  | 32
  | 33
  | 34
  | 40
  | 41
  | 44
  | 46
  | 58
  | 59
  | 63
  | 91
  | 93
  | 0x201c
  | 0x201d)
}

///|
fn simple_copy(s : String, w : String) -> Bool {
  let mut at = 0
  while at < s.length() {
    guard s[at:].find(w[:]) is Some(delta) else { return false }
    let i = at + delta
    if isolated(s, i - 1) && isolated(s, i + w.length()) {
      return true
    }
    at = i + 1
  }
  false
}

///|
fn plain_half(s : String) -> Bool {
  if s.length() < 2 || s.length() > 24 {
    return false
  }
  for i in 0..<s.length() {
    if !lower_at(s, i) {
      return false
    }
  }
  true
}

///|
fn ambiguous_prefix(s : String) -> Bool {
  match s {
    "un"
    | "co"
    | "re"
    | "de"
    | "no"
    | "non"
    | "pre"
    | "post"
    | "semi"
    | "anti"
    | "over"
    | "under"
    | "inter"
    | "cross"
    | "mid"
    | "multi"
    | "self"
    | "well"
    | "ex"
    | "pro"
    | "counter"
    | "high"
    | "low"
    | "off"
    | "on"
    | "sub"
    | "intra"
    | "out"
    | "near" => true
    _ => false
  }
}

///|
/// Verify an ordinary word elsewhere in the same edition. A single
/// explicit compound anywhere vetoes the inference, even if the
/// unbroken form occurs many times. Cache both outcomes.
pub fn SpellingBook::attests(
  self : SpellingBook,
  l : String,
  r : String,
) -> Bool {
  let size = l.length() + r.length()
  if size < 6 ||
    size > 32 ||
    !plain_half(l) ||
    !plain_half(r) ||
    ambiguous_prefix(l) {
    return false
  }
  let key = l + "-" + r
  if self.known.get(key) is Some(v) {
    return v
  }
  if self.credit < self.units || self.known.length() >= 512 {
    return false
  }
  self.credit -= self.units
  let mut found = false
  let plain = l + r
  for page in self.raw {
    let lower = page.to_lower()
    if lower.contains(key[:]) ||
      lower.contains((l + "‐" + r)[:]) ||
      lower.contains((l + "‑" + r)[:]) ||
      lower.contains((l + "−" + r)[:]) {
      self.known[key] = false
      return false
    }
    if !found && simple_copy(page, plain) {
      found = true
    }
  }
  self.known[key] = found
  found
}
