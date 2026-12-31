///|
/// A stop is significant. A caller may search the previous sheet only
/// after a clear page with no heading, never past a conflicting label.
#derive(Eq, Debug)
pub(all) enum HeadingScan {
  Blocked
  Continue
  Heading(String, String)
}

///|
/// The local text, dimensions and baselines must all support reading the
/// glyphs from left to right. A single superscript cannot make a heading.
fn PrintedPage::heading_line(
  page : PrintedPage,
  row : Int32,
  glyphs : FixedArray[Double],
  body : Double,
) -> Int32 {
  let first = page.lines[row]
  let stop = page.limit(row)
  let mut large = 0
  for i in first..<stop {
    let k = 8 * i
    for j in k..<(k + 6) {
      if !(glyphs[j].abs() < 100000.0) {
        return -1
      }
    }
    if glyphs[k + 5] >= body * 1.1 {
      large += 1
    }
  }
  if 2 * large < stop - first {
    return 0
  }
  let start = 8 * first
  let em = glyphs[start + 5]
  if em < body * 1.1 || em > body * 2.5 || stop - first > 180 {
    return -1
  }
  for i in first..<stop {
    let k = 8 * i
    if (glyphs[k + 1] - glyphs[start + 1]).abs() > 0.08 * em ||
      (glyphs[k + 3] - glyphs[start + 1]).abs() > 0.08 * em ||
      (glyphs[k + 5] - em).abs() > 0.07 * em ||
      glyphs[k + 4].abs() > 0.03 * em ||
      glyphs[k + 2] <= glyphs[k] ||
      (i > first && (glyphs[k] - glyphs[k - 6]).abs() > 1.40 * em) {
      return -1
    }
  }
  1
}

///|
/// A page may put the folio before the text in extraction order. A
/// measured run can justify skipping exactly the printed count, never
/// an ordinary numbered heading or the text after one.
fn bare_count(
  line : String,
  number : Int32,
  total : Int32,
  measured : Bool,
) -> Bool {
  measured &&
  number >= 1 &&
  number <= total &&
  total >= 4 &&
  line == counter_label(number, total)
}

///|
fn possible_subheading(
  page : PrintedPage,
  row : Int32,
  glyphs : FixedArray[Double],
  em : Double,
  value : String,
  hints : FixedArray[String],
) -> Bool {
  let n = value.length()
  if n == 0 {
    return false
  }
  let end = value[n - 1].to_int()
  if hints.contains(value) {
    return true
  }
  let start = page.lines[row]
  let spacing = if row + 1 < page.lines.length() {
    glyphs[8 * start + 1] - glyphs[8 * page.lines[row + 1] + 1]
  } else {
    0.0
  }
  let gap = if row > 0 {
    glyphs[8 * page.lines[row - 1] + 1] - glyphs[8 * start + 1]
  } else {
    0.0
  }
  // Stand-alone short text, including a title in the same font as the
  // body, is a reason to stop looking for an earlier, larger heading.
  (
    (n <= 46 && (row < 5 || gap >= 1.70 * em)) ||
    (n <= 80 && spacing >= 1.70 * em)
  ) &&
  !(end is (33 | 44 | 45 | 46 | 59 | 63 | 8208 | 12290))
}

///|
/// Keep the lines of the preceding hierarchy separate. A matching
/// secondary heading must never hide a changed chapter on this sheet.
/// The exact comparison deliberately vetoes a reflowed parent when its
/// reading is uncertain.
fn PrintedPage::prior_titles(
  self : PrintedPage,
  anchor : Int32,
  glyphs : FixedArray[Double],
  body_size : Double,
  number : Int32,
  total : Int32,
  measured : Bool,
) -> String? {
  let prior = StringBuilder()
  let mut n = 0
  let em = glyphs[self.lines[anchor] * 8 + 5]
  let mut prose = 0
  let mut line = anchor
  while line > 0 {
    line -= 1
    let k = line
    let found = self.heading_line(k, glyphs, body_size)
    if found < 0 {
      return None
    }
    if found == 0 {
      let line = self.line(k)
      if prose == 0 &&
        anchor - k <= 3 &&
        !bare_count(line, number, total, measured) &&
        possible_subheading(self, k, glyphs, body_size, line, []) {
        if line.length() > 240 {
          return None
        }
        prior.write_string(line)
        prior.write_char('\n')
      }
      if self.limit(k) - self.lines[k] >= 28 {
        prose += 1
      }
      continue
    }
    // A separate, finished body paragraph between two equally sized
    // heads makes the older one a sibling. A larger heading can still
    // govern both and must agree in both editions.
    let prior_em = glyphs[self.lines[k] * 8 + 5]
    if prose >= 3 && prior_em <= em * 1.04 {
      continue
    }
    if found == 1 {
      let s = self.line(k)
      if s.length() == 0 || s.length() > 240 || n >= 36 {
        return None
      }
      n += 1
      prior.write_string(s)
      prior.write_char('\n')
    }
  }
  Some(prior.to_string())
}

///|
/// Return the nearest physically larger line or cluster of adjoining
/// lines. Preserve spaces, capitalization and numbers across reflow.
/// before is the selection start, or the end of an earlier full page.
/// A blocked page must not be skipped. The host must independently
/// establish that this is a unique heading and that both passages agree.
pub fn PrintedPage::preceding_heading(
  self : PrintedPage,
  before : Int32,
  body_size : Double,
  glyphs : FixedArray[Double],
  hints : FixedArray[String],
  number : Int32,
  total : Int32,
  measured : Bool,
  running_doi : Bool,
) -> HeadingScan {
  if !(body_size >= 4.0 && body_size <= 28.0) ||
    self.lines.length() > 1200 ||
    self.raw.length() > 80000 ||
    self.text.length() > 80000 ||
    glyphs.length() != 8 * self.text.length() ||
    before < 0 ||
    before > self.text.length() ||
    !self.edge(before) ||
    hints.length() > 24 {
    return Blocked
  }
  let stop = if before == self.text.length() {
    self.lines.length()
  } else {
    self.line_at(before)
  }
  let mut i = stop
  let mut anchor = ""
  let mut top = -1
  let mut tail = -1
  while i > 0 {
    i -= 1
    let kind = self.heading_line(i, glyphs, body_size)
    if kind < 0 {
      return Blocked
    }
    let text = self.line(i)
    if text.is_empty() {
      return Blocked
    }
    if bare_count(text, number, total, measured) {
      if tail >= 0 {
        break
      }
      continue
    }
    if i == 0 &&
      kind == 0 &&
      measured &&
      running_doi &&
      self.lines.length() >= 3 &&
      bare_count(self.line(1), number, total, true) &&
      text.contains("https://doi.org/10.") &&
      (glyphs[1] - glyphs[8 * self.lines[1] + 1]).abs() <= 0.12 * body_size &&
      (glyphs[5] - glyphs[8 * self.lines[1] + 5]).abs() <= 0.15 * body_size &&
      glyphs[(self.lines[1] - 1) * 8 + 2] < glyphs[self.lines[1] * 8] {
      break
    }
    if kind == 0 {
      if tail >= 0 {
        break
      }
      if possible_subheading(self, i, glyphs, body_size, text, hints) {
        return Blocked
      }
      continue
    }
    if tail < 0 {
      anchor = text
      tail = i
      top = i
    } else {
      let a = 8 * self.lines[i]
      let b = 8 * self.lines[i + 1]
      let em = glyphs[a + 5]
      let lead = glyphs[a + 1] - glyphs[b + 1]
      if (em - glyphs[b + 5]).abs() > 0.05 * em ||
        (glyphs[a] - glyphs[b]).abs() > 0.8 * em ||
        lead > 2.0 * em ||
        lead < 0.80 * em {
        break
      }
      if tail - i >= 4 {
        return Blocked
      }
      anchor = text + " " + anchor
      top = i
    }
  }
  if tail < 0 {
    return Continue
  }
  if anchor.length() < 5 ||
    anchor.length() > 200 ||
    anchor.has_suffix("-") ||
    anchor.has_suffix("‐") ||
    anchor.has_suffix(":") {
    return Blocked
  }
  let mut letters = 0
  for c in anchor {
    if alphabetic(c.to_int()) {
      letters += 1
    }
  }
  if letters < 4 {
    return Blocked
  }
  guard self.prior_titles(top, glyphs, body_size, number, total, measured)
    is Some(prior) else {
    return Blocked
  }
  Heading(anchor, prior)
}
