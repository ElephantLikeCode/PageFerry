///|
/// The entire margin must abut this particular quote on this particular
/// page. An ellipsis in the source is never an instruction to skip text.
fn margin_key(
  full : String,
  lead : String,
  marked : String,
  tail : String,
) -> (Int32, Int32)? {
  if full.length() < 12 ||
    full.length() > 2400 ||
    lead.length() > 512 ||
    tail.length() > 512 ||
    marked.length() < 1 ||
    marked.length() > 224 ||
    full.contains("…") ||
    full.contains("\n") ||
    full.contains("\t") {
    return None
  }
  let left = if lead.has_prefix("…") { lead[1:].to_owned() } else { lead }
  let right = if tail.has_suffix("…") {
    tail[:tail.length() - 1].to_owned()
  } else {
    tail
  }
  // Captions are compared forward, including the prefix before a quote.
  // A clipped mark shows the *first* part of one long replacement.
  let split = marked.has_suffix("…")
  let visible = if split {
    marked[:marked.length() - 1].to_owned()
  } else {
    marked
  }
  if visible.contains("…") ||
    visible.trim().is_empty() ||
    (split && visible.trim().length() < 24) {
    return None
  }
  let key = left + visible + (if split { "" } else { right })
  if key.length() < 12 || (!split && left.length() + right.length() < 10) {
    return None
  }
  guard full.find(key[:]) is Some(i) else { return None }
  if (i > 0) != lead.has_prefix("…") ||
    full[i + (if full[i].to_int() is (0xd800..<=0xdbff) { 2 } else { 1 }):].find(
      key[:],
    )
    is Some(_) {
    return None
  }
  let j = i + key.length()
  if split {
    if j >= full.length() {
      return None
    }
    if !right.is_empty() {
      guard full[j:].find(right[:]) is Some(n) else { return None }
      if n == 0 ||
        (j + n + right.length() < full.length()) != tail.has_suffix("…") {
        return None
      }
    } else if !tail.is_empty() {
      return None
    }
  } else if (j < full.length()) != tail.has_suffix("…") {
    return None
  }
  let mut a = i + left.length()
  let mut b = a + visible.length()
  while a < b && full[a] == ' ' {
    a += 1
  }
  while a < b && full[b - 1] == ' ' {
    b -= 1
  }
  if a >= b ||
    full[a].to_int() is (0xdc00..<=0xdfff) ||
    full[b - 1].to_int() is (0xd800..<=0xdbff) {
    return None
  }
  Some((a, b))
}

///|
fn word_half(s : String, i : Int32) -> Bool {
  guard i > 0 && i < s.length() else { return false }
  let word = fn(n : Int32) {
    n is (48..<=57 | 65..<=90 | 97..<=122 | 0xc0..<=0x2af | 0x300..<=0x52f)
  }
  word(s[i - 1].to_int()) && word(s[i].to_int())
}

///|
/// Display-only. Return the original raw UTF-16 interval of the visible
/// words in a previously verified caption, never the omitted continuation.
/// The caller still checks raw text, printed glyphs and reversible quads.
pub fn ReflowPage::caption_ink(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  before : Bool,
  full : String,
  lead : String,
  marked : String,
  tail : String,
) -> (Int32, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard margin_key(full, lead, marked, tail) is Some((a, b)) else {
    return None
  }
  let at = if before { lo - full.length() } else { hi }
  let stop = at + full.length()
  if at < 0 ||
    stop > self.text.length() ||
    self.text[at].to_int() is (0xdc00..<=0xdfff) ||
    self.text[stop - 1].to_int() is (0xd800..<=0xdbff) ||
    self.text[at:stop] != full[:] ||
    self.text.find(full[:]) != Some(at) {
    return None
  }
  // A duplicate ending right at the bottom of a page lacks the final
  // separator. Compare the visible frame too, without its outer spaces.
  let face = full.trim()
  guard !face.is_empty() else { return None }
  let pos = at + (if full[0] == ' ' { 1 } else { 0 })
  let step = if self.text[pos].to_int() is (0xd800..<=0xdbff) { 2 } else { 1 }
  if self.text.find(face) != Some(pos) ||
    self.text[pos + step:].find(face) is Some(_) {
    return None
  }
  let x = at + a
  let y = at + b
  if word_half(self.text, x) ||
    word_half(self.text, y) ||
    (x > 0 && self.raw_at[x - 1] == self.raw_at[x]) ||
    (y < self.text.length() && self.raw_at[y - 1] == self.raw_at[y]) {
    return None
  }
  let l = self.raw_at[x]
  let k = self.raw_at[y - 1]
  let raw = self.page.raw
  let h = k + (if raw[k].to_int() is (0xd800..<=0xdbff) { 2 } else { 1 })
  if l < 0 ||
    h > raw.length() ||
    h <= l ||
    h - l > 392 ||
    (if before {
      h > self.page.starts[first]
    } else {
      l < self.page.starts[last]
    }) {
    return None
  }
  // A wrapped word can be supporting context. Never hide a printed
  // hyphen within the part underlined by this conservative display.
  for (u, v) in self.breaks {
    if (u >= x && u <= y) || (v >= l && v < h) {
      return None
    }
  }
  for ch in raw {
    if ch.to_int()
      is (0..<=8
      | 11..<=31
      | 127..<=159
      | 0xad
      | 0x61c
      | 0x200b..<=0x200f
      | 0x2028..<=0x202e
      | 0x2060..<=0x206f
      | 0xfeff
      | 0xfffd) {
      return None
    }
  }
  Some((l, h))
}
