///|
/// Projection of a PDF page. Search offsets, display offsets and line
/// boundaries are distinct. A single displayed glyph can contribute more
/// than one unit to the search string, as in the printed ligature "ﬁ".
struct PrintedPage {
  text : String
  raw : String
  starts : FixedArray[Int32]
  lines : FixedArray[Int32]
}

///|
/// The offsets table contains one raw UTF-16 start per search code unit
/// followed by a sentinel equal to the length of the displayed page.
/// Each line starts at the first searchable unit of its first glyph.
/// Coordinates belong to the extraction, not to a reflowed rendering.
pub fn PrintedPage::from_layout(
  text : String,
  raw : String,
  offsets : FixedArray[Int32],
  lines : FixedArray[Int32],
) -> PrintedPage? {
  let n = text.length()
  if n == 0 ||
    n > 4000000 ||
    raw.length() > 8000000 ||
    offsets.length() != n + 1 ||
    offsets[n] != raw.length() ||
    lines.length() == 0 ||
    lines.length() > n ||
    lines[0] != 0 {
    return None
  }
  let mut prior = -1
  for i in 0..<n {
    let p = offsets[i]
    if p < 0 ||
      p < prior ||
      p >= raw.length() ||
      (
        p > 0 &&
        raw[p].to_int() is (0xDC00..<=0xDFFF) &&
        raw[p - 1].to_int() is (0xD800..<=0xDBFF)
      ) {
      return None
    }
    prior = p
  }
  prior = -1
  for k in lines {
    if k <= prior || k >= n || (k > 0 && offsets[k] == offsets[k - 1]) {
      return None
    }
    prior = k
  }
  Some({ text, raw, starts: offsets.copy(), lines: lines.copy(), })
}

///|
/// A selectable boundary must not cut a displayed glyph in half.
pub fn PrintedPage::edge(self : PrintedPage, index : Int32) -> Bool {
  if index < 0 || index > self.text.length() {
    return false
  }
  index == 0 || self.starts[index] != self.starts[index - 1]
}

///|
fn PrintedPage::contains(
  self : PrintedPage,
  start : Int32,
  end : Int32,
) -> Bool {
  end > start && self.edge(start) && self.edge(end)
}

///|
/// Returns the exact displayed text for a complete, nonempty selection.
/// A cut through one glyph returns None. Context windows can be clipped
/// separately without changing these offsets.
pub fn PrintedPage::selection(
  self : PrintedPage,
  start : Int32,
  end : Int32,
) -> String? {
  if !self.contains(start, end) {
    return None
  }
  let s = self.raw[self.starts[start]:self.starts[end]].trim().to_owned()
  if s == "" {
    None
  } else {
    Some(s)
  }
}

///|
fn PrintedPage::display(
  self : PrintedPage,
  start : Int32,
  end : Int32,
) -> String {
  let left = if start < 0 { 0 } else { start }
  let mut right = if end > self.text.length() {
    self.text.length()
  } else {
    end
  }
  if right <= left {
    return ""
  }
  while !self.edge(right) {
    right += 1
  }
  self.raw[self.starts[left]:self.starts[right]].trim().to_owned()
}

///|
fn PrintedPage::line_at(self : PrintedPage, pos : Int32) -> Int32 {
  let mut lo = 0
  let mut hi = self.lines.length()
  while lo + 1 < hi {
    let mid = lo + (hi - lo) / 2
    if self.lines[mid] <= pos {
      lo = mid
    } else {
      hi = mid
    }
  }
  lo
}

///|
fn PrintedPage::limit(self : PrintedPage, line : Int32) -> Int32 {
  if line + 1 >= self.lines.length() {
    self.text.length()
  } else {
    self.lines[line + 1]
  }
}

///|
fn PrintedPage::line(self : PrintedPage, index : Int32) -> String {
  if index < 0 || index >= self.lines.length() {
    return ""
  }
  self.words(self.lines[index], self.limit(index))
}

///|
/// Common Han blocks and compatibility ideographs. Keep an ordinary
/// space between Latin words even if they straddle a physical line.
fn han(c : Char) -> Bool {
  c.to_int()
  is (0x2E80..<=0x2E99
  | 0x2E9B..<=0x2EF3
  | 0x2F00..<=0x2FD5
  | 0x3005
  | 0x3007
  | 0x3021..<=0x3029
  | 0x3038..<=0x303B
  | 0x3400..<=0x4DBF
  | 0x4E00..<=0x9FFF
  | 0xF900..<=0xFA6D
  | 0xFA70..<=0xFAD9
  | 0x16FE2
  | 0x16FE3
  | 0x16FF0
  | 0x16FF1
  | 0x20000..<=0x2A6DF
  | 0x2A700..<=0x2B739
  | 0x2B740..<=0x2B81D
  | 0x2B820..<=0x2CEA1
  | 0x2CEB0..<=0x2EBE0
  | 0x2EBF0..<=0x2EE5D
  | 0x2F800..<=0x2FA1D
  | 0x30000..<=0x3134A
  | 0x31350..<=0x323AF)
}

///|
/// Text comparison for reflow. Collapse horizontal runs, suppress just
/// a solitary line break between Han characters, retain punctuation,
/// spelling and numbers. No compatibility or case folding here.
pub fn printed_words(s : String) -> String {
  let out = StringBuilder()
  let mut pending = 0
  let mut prior_han = false
  let mut seen = false
  for c in s.trim() {
    if c is (' ' | '\n' | '\t') {
      pending = if c == '\n' && pending == 0 && prior_han { 1 } else { 2 }
      continue
    }
    let current = han(c)
    if seen && (pending == 2 || (pending == 1 && !current)) {
      out.write_char(' ')
    }
    pending = 0
    prior_han = current
    seen = true
    out.write_char(c)
  }
  out.to_string()
}

///|
fn PrintedPage::words(self : PrintedPage, start : Int32, end : Int32) -> String {
  printed_words(self.display(start, end))
}

///|
/// A complete selection paired with its source page. No public field
/// permits substituting an unchecked position for the validated offset.
struct Passage {
  page : PrintedPage
  first : Int32
  last : Int32
}

///|
pub fn PrintedPage::passage(
  self : PrintedPage,
  first : Int32,
  last : Int32,
) -> Passage? {
  if !self.contains(first, last) {
    return None
  }
  Some({ page: self, first, last, })
}

///|
pub fn Passage::printed(self : Passage) -> String {
  self.page.display(self.first, self.last)
}

///|
fn Passage::key(self : Passage) -> String {
  self.page.text[self.first:self.last].to_owned()
}

///|
fn Passage::window(self : Passage, before : Int32, after : Int32) -> String {
  self.page.words(self.first - before, self.last + after)
}

///|
fn Passage::clean_edges(self : Passage, before : Int32, after : Int32) -> Bool {
  self.page.edge(self.first - before) && self.page.edge(self.last + after)
}

///|
/// Count the contiguous run of identical search units on each side.
/// 256 units per wing is the longest window used by the reader.
pub fn Passage::shared_flanks(
  self : Passage,
  other : Passage,
) -> (Int32, Int32) {
  let p = self.page.text
  let q = other.page.text
  let mut l = 0
  let mut r = 0
  while l < 256 &&
        l < self.first &&
        l < other.first &&
        p[self.first - l - 1] == q[other.first - l - 1] {
    l += 1
  }
  while r < 256 &&
        self.last + r < p.length() &&
        other.last + r < q.length() &&
        p[self.last + r] == q[other.last + r] {
    r += 1
  }
  (l, r)
}
