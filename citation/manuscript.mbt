///|
/// Compare complete draft datelines with the same Gregorian date
/// validation as other preprints. Never strip a date from ordinary prose.
fn draft_day(text : String) -> Int32? {
  let prefix = "Draft version "
  if text.length() > 48 || !text.has_prefix(prefix[:]) {
    return None
  }
  guard text[prefix.length():].split_once(" ") is Some((month, rest)) else {
    return None
  }
  guard rest.split_once(", ") is Some((day, y)) else { return None }
  preprint_day(
    "Preprint " + day.to_owned() + " " + month.to_owned() + " " + y.to_owned(),
  )
}

///|
/// The entire title and author block above the abstract must match.
/// These checks alone cannot establish that two files are editions of
/// the same work. Supply an independently verified manuscript identifier.
pub fn Passage::draft_front(
  self : Passage,
  peer : Passage,
  prior : String,
  revised : String,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  let p = self.page
  let q = peer.page
  if prior == "" ||
    prior != revised ||
    self.last - self.first < 18 ||
    self.last - self.first > 300 ||
    p.lines.length() < 7 ||
    q.lines.length() < 7 ||
    self.printed() != peer.printed() {
    return false
  }
  guard draft_day(p.line(0)) is Some(d1) else { return false }
  guard draft_day(q.line(0)) is Some(d2) else { return false }
  if d2 <= d1 || d2 - d1 > 1830 {
    return false
  }
  let n = (p.lines.length() - 1).min(48).min(q.lines.length() - 1)
  for i in 1..<n {
    if p.lines[i + 1] > self.first || q.lines[i + 1] > peer.first {
      return false
    }
    let label = p.line(i)
    if label == "" || label.length() > 280 || label != q.line(i) {
      return false
    }
    if label == "ABSTRACT" || label == "Abstract" {
      if i < 3 ||
        p.lines[i] - p.lines[1] < 64 ||
        self.first - p.lines[i + 1] < 80 ||
        peer.first - q.lines[i + 1] < 80 {
        return false
      }
      return self.frame_ok(peer, 80, old, next) &&
        self.window(80, 80) == peer.window(80, 80)
    }
  }
  false
}

///|
/// Check a page number in the running margin of an identified manuscript.
/// This path accepts no adjacent title: five bare, correctly placed page
/// numbers on both sides, including each opposite leaf, are required.
/// Inspect both ends of the quote independently to reject repeated text.
/// The calling application still checks possible changes of section.
pub fn Passage::numbered_body(
  self : Passage,
  peer : Passage,
  from : Int32,
  to : Int32,
  prior : String,
  revised : String,
  left : RunningHeads,
  right : RunningHeads,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  if prior == "" ||
    prior != revised ||
    from < 1 ||
    to < 1 ||
    from > 1699 ||
    to > 1699 ||
    from == to ||
    (from - to).abs() > 6 ||
    self.last - self.first < 18 ||
    self.last - self.first > 300 ||
    self.printed() != peer.printed() {
    return false
  }
  guard left.at(from, self.page) is Some(x) else { return false }
  guard right.at(to, peer.page) is Some(y) else { return false }
  if x.title != "" || y.title != "" {
    return false
  }
  for i in 0..<2 {
    let j = if left.start % 2 == right.start % 2 { i } else { 1 - i }
    if !left.labels[i].matches(right.labels[j]) {
      return false
    }
  }
  let wing = 88
  if self.first < self.page.lines[1] + wing ||
    peer.first < peer.page.lines[1] + wing ||
    !self.frame_ok(peer, wing, old, next) ||
    self.window(wing, wing) != peer.window(wing, wing) {
    return false
  }
  for
    flank in [
      self.page.text[self.first - wing:self.first].to_owned(),
      self.page.text[self.last:self.last + wing].to_owned(),
    ] {
    if old.classify(flank) != Unique || next.classify(flank) != Unique {
      return false
    }
  }
  true
}
