///|
/// A reading aid for a selected passage. Never an authorization to place a mark.
/// Neither the location nor the surrounding sentences are part of this test.
#derive(Eq, Debug)
pub enum SelectionDelta {
  SamePrint
  BreakSpelling
  InspectText
}

///|
priv struct PrintedSelection {
  retained : String
  joined : String?
}

///|
fn lowercase_at(s : String, pos : Int32) -> Bool {
  pos >= 0 && pos < s.length() && s[pos].to_int() is (97..<=122)
}

///|
/// Normalize horizontal or vertical ASCII layout runs to a single separator.
/// A hyphen followed immediately by a line break has two readings. Retain
/// its ink first and permit one alternate reading only between letter pairs.
fn selection_ink(s : String) -> PrintedSelection? {
  if s.length() < 1 || s.length() > 320 || index_paper(s) is None {
    return None
  }
  let kept = StringBuilder()
  let joined = StringBuilder()
  let mut cuts = 0
  let mut i = 0
  let mut space = false
  let mut started = false
  while i < s.length() {
    let n = s[i].to_int()
    if n is (9 | 10 | 13 | 32) {
      space = started
      i += 1
      continue
    }
    if spaces(n) {
      return None
    }
    if space {
      kept.write_char(' ')
      joined.write_char(' ')
      space = false
    }
    started = true
    if n is (45 | 0x2010) && i + 1 < s.length() {
      let next = if s[i + 1] == '\r' { i + 2 } else { i + 1 }
      if next < s.length() &&
        s[next] == '\n' &&
        lowercase_at(s, i - 2) &&
        lowercase_at(s, i - 1) &&
        lowercase_at(s, next + 1) &&
        lowercase_at(s, next + 2) {
        kept.write_view(s[i:i + 1])
        cuts += 1
        i = next + 1
        continue
      }
    }
    let end = if n is (0xd800..<=0xdbff) { i + 2 } else { i + 1 }
    kept.write_view(s[i:end])
    joined.write_view(s[i:end])
    i = end
  }
  if !started {
    return None
  }
  Some({
    retained: kept.to_string(),
    joined: if cuts == 1 {
      Some(joined.to_string())
    } else {
      None
    },
  })
}

///|
/// Compare text inside the two highlights. Case, signs, digits, symbols
/// and word boundaries are significant. A possible dehyphenation stays
/// separate from an identical printed selection. Uncertain inputs need review.
pub fn selection_delta(old : String, next : String) -> SelectionDelta {
  guard selection_ink(old) is Some(a) else { return InspectText }
  guard selection_ink(next) is Some(b) else { return InspectText }
  if a.retained == b.retained {
    return SamePrint
  }
  if a.joined == Some(b.retained) || b.joined == Some(a.retained) {
    return BreakSpelling
  }
  InspectText
}
