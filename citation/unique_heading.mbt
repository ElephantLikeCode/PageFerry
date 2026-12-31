///|
/// Count complete standalone occurrences, allowing different wrapping.
/// Include running heads, captions, contents and end matter. A second
/// occurrence anywhere disqualifies this witness, even on the same page.
/// Callers must still verify that the instance they saw is a heading.
pub fn SpellingBook::unique_heading(self : SpellingBook, name : String) -> Bool {
  if name.length() < 5 || name.length() > 200 || printed_words(name) != name {
    return false
  }
  let expected = name.to_lower()
  let key = "heading/" + expected
  if self.known.get(key) is Some(ok) {
    return ok
  }
  if self.known.length() >= 256 || self.credit < self.units {
    return false
  }
  self.credit -= self.units
  let mut count = 0
  for raw in self.raw {
    let lines = raw.split("\n").to_array()
    if lines.length() > 6000 {
      return false
    }
    for i in 0..<lines.length() {
      let line = lines[i]
      if line.length() == 0 || line.length() > 2 * name.length() {
        continue
      }
      let mut s = printed_words(line.to_owned()).to_lower()
      if s.is_empty() || !expected.has_prefix(s) {
        continue
      }
      let mut j = i + 1
      while j < lines.length() && j < i + 4 && s.length() < expected.length() {
        if lines[j].length() > 2 * name.length() {
          break
        }
        let extra = printed_words(lines[j].to_owned()).to_lower()
        if extra.is_empty() {
          break
        }
        s = s + " " + extra
        if !expected.has_prefix(s) {
          break
        }
        j += 1
      }
      if s == expected {
        count += 1
        if count > 1 {
          self.known[key] = false
          return false
        }
      }
    }
  }
  self.known[key] = count == 1
  count == 1
}
