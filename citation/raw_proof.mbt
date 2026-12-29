///|
/// The upstream matcher identifies the kind of evidence to check. No
/// fallback from one kind to a different, easier condition is allowed.
#derive(Eq, Debug)
pub(all) enum ProofKind {
  SameSheet
  Bracket
  TextRun
  IntactBlock
  WrapContext
  Reflow
  PageNumber
  PassageContext
  MatchingWindow
  NumberedTitle
  IndexEntry
}

///|
#derive(Eq, Debug)
pub(all) enum RawProof {
  Verified
  DifferentText
  DifferentFrame
  SplitGlyph
  TooLittleText
  UnsupportedPattern
  CheckRunningTitle
}

///|
fn decimal_token(s : StringView, max : Int32) -> Bool {
  if s.is_empty() || s.length() > max {
    return false
  }
  for c in s {
    if !(c is ('0'..<='9')) {
      return false
    }
  }
  true
}

///|
fn numbered_title(line : String) -> Bool {
  let mut fields = 0
  for part in line.split(".") {
    if !decimal_token(part, 3) {
      return false
    }
    fields += 1
  }
  fields > 1
}

///|
/// Index page references can change while the entry itself remains
/// identical. Drop only dot leaders followed by a complete page number.
fn index_text(line : String) -> String {
  let n = line.length()
  let mut start = n
  while start > 0 && line[start - 1].to_int() is (48..<=57) {
    start -= 1
  }
  if start == n || n - start > 5 {
    return line
  }
  let mut dots = 0
  while start > 0 {
    let c = line[start - 1].to_int()
    if c == 46 {
      dots += 1
    } else if c != 32 {
      break
    }
    start -= 1
  }
  if dots < 5 {
    line
  } else {
    line[:start].trim().to_owned()
  }
}

///|
fn Passage::raw_run(a : Passage, b : Passage, kind : ProofKind) -> RawProof {
  let (l, r) = if kind == Bracket {
    (44, 44)
  } else {
    let (prefix, suffix) = a.shared_flanks(b)
    let max = if kind == TextRun { 96 } else { 256 }
    let left = if prefix > max { max } else { prefix }
    let right = if suffix > max { max } else { suffix }
    if kind == IntactBlock && (left < 56 || right < 56 || left + right < 160) {
      return TooLittleText
    }
    if left < 18 || right < 18 || left + right < 64 {
      return TooLittleText
    }
    if !a.clean_edges(left, right) || !b.clean_edges(left, right) {
      return SplitGlyph
    }
    (left, right)
  }
  if a.printed() != b.printed() {
    return DifferentText
  }
  if a.window(l, r) != b.window(l, r) {
    DifferentFrame
  } else {
    Verified
  }
}

///|
fn Passage::index_proof(a : Passage, b : Passage) -> RawProof {
  let l = a.page.line_at(a.first)
  let r = b.page.line_at(b.first)
  if l == 0 ||
    r == 0 ||
    l + 1 >= a.page.lines.length() ||
    r + 1 >= b.page.lines.length() {
    return TooLittleText
  }
  for j in 0..<3 {
    let u = index_text(a.page.line(l + j - 1))
    let v = index_text(b.page.line(r + j - 1))
    if u == "" || u != v {
      return DifferentFrame
    }
  }
  Verified
}

///|
/// Independent displayed-text check for a proposed pair. Call only
/// after every page has been extracted and both spans are free of
/// uncertain glyphs. A positive result leaves layout, collisions and
/// final PDF writing to the caller. CheckRunningTitle is a deferral.
pub fn Passage::verify(a : Passage, b : Passage, kind : ProofKind) -> RawProof {
  let p = a.page
  let q = b.page
  if a.printed() == "" || b.printed() == "" || a.key() != b.key() {
    return DifferentText
  }
  match kind {
    SameSheet => if p.raw == q.raw { Verified } else { DifferentFrame }
    Bracket | TextRun | IntactBlock => a.raw_run(b, kind)
    WrapContext =>
      if a.window(36, 36) == b.window(36, 36) {
        Verified
      } else {
        DifferentFrame
      }
    Reflow =>
      if printed_words(p.raw) == printed_words(q.raw) {
        Verified
      } else {
        DifferentFrame
      }
    PageNumber => {
      let x = p.lines[p.lines.length() - 1]
      let y = q.lines[q.lines.length() - 1]
      if !decimal_token(p.display(x, p.text.length())[:], 5) ||
        !decimal_token(q.display(y, q.text.length())[:], 5) {
        return UnsupportedPattern
      }
      if p.words(0, x) == q.words(0, y) && a.last <= x && b.last <= y {
        Verified
      } else {
        DifferentFrame
      }
    }
    PassageContext | MatchingWindow => {
      let n = if kind == MatchingWindow { 64 } else { 88 }
      if a.window(n, n) != b.window(n, n) {
        return DifferentFrame
      }
      if p.line(0) == q.line(0) {
        return Verified
      }
      if kind == PassageContext &&
        a.first - n > p.limit(0) &&
        b.first - n > q.limit(0) {
        return CheckRunningTitle
      }
      DifferentFrame
    }
    NumberedTitle => {
      let l = p.lines[p.line_at(a.first)]
      let r = q.lines[q.line_at(b.first)]
      if !numbered_title(p.display(l, a.first)) ||
        !numbered_title(q.display(r, b.first)) {
        return UnsupportedPattern
      }
      if p.words(a.last, a.last + 72) == q.words(b.last, b.last + 72) {
        Verified
      } else {
        DifferentFrame
      }
    }
    IndexEntry => a.index_proof(b)
  }
}
