///|
/// A narrow comparison of page furniture. A positive decision always
/// requires an independent text frame and document uniqueness.
#derive(Eq, Debug)
pub(all) enum EditionProof {
  Unconfirmed
  DateTypography
  ShiftedPagination
  CaptionStyle
  ResetLigatures
}

///|
/// Expand only the five f combinations. Unicode compatibility folding
/// would also erase changes to measurements, exponents and identifiers.
fn expand_type(text : String) -> String {
  let out = StringBuilder()
  for c in text {
    match c {
      'ﬀ' => out.write_string("ff")
      'ﬁ' => out.write_string("fi")
      'ﬂ' => out.write_string("fl")
      'ﬃ' => out.write_string("ffi")
      'ﬄ' => out.write_string("ffl")
      _ => out.write_char(c)
    }
  }
  out.to_string()
}

///|
fn same_type(a : String, b : String) -> Bool {
  a == b || expand_type(a) == expand_type(b)
}

///|
/// Align the printing of an actual date interval rather than ignoring
/// dashes in general. Opposite signs or a different year must disagree.
fn day_interval(line : String) -> (Int32, Int32, String)? {
  if line.length() > 200 {
    return None
  }
  guard line.split_once(", ") is Some((first, rest)) else { return None }
  guard rest.split_once(" ©") is Some((y, rights)) else { return None }
  guard year(y) is Some(_) else { return None }
  if rights.length() < 14 || !rights.has_prefix(y) || rights[4] != ' ' {
    return None
  }
  let pair = match first.split_once("–") {
    Some(x) => Some(x)
    None => first.split_once("-")
  }
  guard pair is Some((l, r)) else { return None }
  guard l.trim().split_once(" ") is Some((month, day)) else { return None }
  let (month2, day2) = match r.trim().split_once(" ") {
    Some(val) => val
    None => (month, r.trim())
  }
  fn get_day(m : StringView, d : StringView) -> Int32? {
    preprint_day(
      "Preprint " + d.to_owned() + " " + m.to_owned() + " " + y.to_owned(),
    )
  }
  guard get_day(month, day) is Some(start) else { return None }
  guard get_day(month2, day2) is Some(finish) else { return None }
  if finish <= start || finish - start > 31 {
    return None
  }
  Some((start, finish, rights.to_owned()))
}

///|
fn caption_number(line : String) -> (String, Int32, String)? {
  guard line.split_once(" ") is Some((kind, rest)) else { return None }
  if kind != "Table" && kind != "Figure" {
    return None
  }
  guard rest.split_once(": ") is Some((id, caption)) else { return None }
  guard positive(id, 4) is Some(n) else { return None }
  if caption.length() < 12 || caption.length() > 150 {
    return None
  }
  Some((kind.to_owned(), n, caption.to_owned()))
}

///|
/// Accept sentence case only for ordinary words with an otherwise all
/// lower-case tail. Preserve variable names, abbreviations and IDs.
fn title_key(line : String) -> String {
  let src = if line.has_suffix(".") {
    line[:line.length() - 1]
  } else {
    line[:]
  }
  let out = StringBuilder()
  let mut first = true
  for w in src.split(" ") {
    if !first {
      out.write_char(' ')
    }
    first = false
    let mut title_case = w.length() >= 4 && w[0].to_int() is (65..<=90)
    if title_case {
      for j in 1..<w.length() {
        if !(w[j].to_int() is (97..<=122)) {
          title_case = false
          break
        }
      }
    }
    if title_case {
      out.write_string(w.to_owned().to_lower())
    } else {
      out.write_string(w.to_owned())
    }
  }
  out.to_string()
}

///|
fn caption_pair(a : String, b : String) -> Bool {
  guard caption_number(a) is Some((ta, na, ca)) else { return false }
  guard caption_number(b) is Some((tb, nb, cb)) else { return false }
  ta == tb && na == nb && title_key(ca) == title_key(cb)
}

///|
fn clean_prose(s : String) -> Bool {
  let mut letters = 0
  let mut gaps = 0
  for c in s {
    if c.to_int()
      is (0..<=31
      | 0x7f..<=0x9f
      | 0x200b..<=0x200f
      | 0x202a..<=0x202e
      | 0x2066..<=0x2069
      | 0xfffd) {
      return false
    }
    if c == ' ' {
      gaps += 1
    } else if alphabetic(c.to_int()) {
      letters += 1
    }
  }
  letters >= 36 && gaps >= 5
}

///|
/// Context on both sides has to be the same *as printed*. Normalized
/// strings and identical punctuation alone would miss a negation or
/// a changed token boundary. The wide key is counted across the book.
fn Passage::frame_ok(
  a : Passage,
  b : Passage,
  reach : Int32,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  if !a.clean_edges(reach, reach) || !b.clean_edges(reach, reach) {
    return false
  }
  let (l, r) = a.shared_flanks(b)
  if l < reach ||
    r < reach ||
    a.key() != b.key() ||
    !same_type(a.printed(), b.printed()) {
    return false
  }
  let head = a.page.words(a.first - reach, a.first)
  let tail = a.page.words(a.last, a.last + reach)
  if !clean_prose(head) ||
    !clean_prose(tail) ||
    !same_type(head, b.page.words(b.first - reach, b.first)) ||
    !same_type(tail, b.page.words(b.last, b.last + reach)) ||
    !same_type(a.window(reach, reach), b.window(reach, reach)) {
    return false
  }
  let key = a.page.text[a.first - reach:a.last + reach].to_owned()
  old.classify(key) == Unique && next.classify(key) == Unique
}

///|
fn PrintedPage::first_block(
  p : PrintedPage,
  q : PrintedPage,
  skip : Int32,
) -> Bool {
  if p.lines.length() < 8 || q.lines.length() < 8 {
    return false
  }
  let x = p.lines[skip]
  let y = q.lines[skip]
  if x + 160 >= p.text.length() ||
    y + 160 >= q.text.length() ||
    !p.edge(x + 160) ||
    !q.edge(y + 160) {
    return false
  }
  let l = p.words(x, x + 160)
  let r = q.words(y, y + 160)
  clean_prose(l) && same_type(l, r)
}

///|
/// A stop added to a caption can affect a host's idea of which lines
/// look like headings. Require every subsequent line break as well as
/// every printed word to be identical, including the aligned selection.
pub fn Passage::identical_body(a : Passage, b : Passage) -> Bool {
  let p = a.page
  let q = b.page
  let n = p.lines.length()
  if n < 8 ||
    n != q.lines.length() ||
    n > 2400 ||
    p.text.length() > 80000 ||
    q.text.length() > 80000 ||
    a.first < p.lines[1] ||
    b.first < q.lines[1] ||
    a.first - p.lines[1] != b.first - q.lines[1] ||
    a.last - p.lines[1] != b.last - q.lines[1] ||
    !caption_pair(p.line(0), q.line(0)) {
    return false
  }
  for line in 1..<n {
    if p.lines[line] - p.lines[1] != q.lines[line] - q.lines[1] ||
      p.line(line) != q.line(line) {
      return false
    }
  }
  p.words(p.lines[1], p.text.length()) == q.words(q.lines[1], q.text.length())
}

///|
/// Confirm matching publication text, page labels and selection frame,
/// or very limited presentation changes to a numbered caption. Pass
/// the bases from PageSeries, never a number parsed from one footer.
/// Indexes must cover the entire respective documents. The host still
/// checks attachment type, completeness, view, conflicts and geometry.
pub fn Passage::edition_proof(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
  page : Int32,
  n : Int32,
  m : Int32,
  left_base : Int32,
  right_base : Int32,
  left : String,
  right : String,
) -> EditionProof {
  let p = a.page
  let q = b.page
  if page < 0 ||
    page >= n ||
    page >= m ||
    n != m ||
    left == right ||
    p.lines.length() < 8 ||
    q.lines.length() < 8 ||
    left_base <= 0 ||
    right_base <= 0 ||
    a.first < p.lines[3] ||
    b.first < q.lines[3] ||
    a.last - a.first < 18 ||
    a.last - a.first > 700 ||
    !a.frame_ok(b, 80, old, next) {
    return Unconfirmed
  }
  if left == p.line(0) && right == q.line(0) {
    if page == 0 &&
      p.line(2) == q.line(2) &&
      p.line(2).length() >= 12 &&
      day_interval(p.line(1)) is Some(date) &&
      day_interval(q.line(1)) == Some(date) &&
      p.first_block(q, 2) {
      if imprint(left) is Some(x) &&
        imprint(right) is Some(y) &&
        renumbered_range(x, y, n, m) &&
        x.first == left_base &&
        y.first == right_base {
        return ShiftedPagination
      }
    }
    if left_base == right_base &&
      caption_pair(left, right) &&
      a.first - p.lines[1] == b.first - q.lines[1] &&
      p.text.length() - p.lines[1] >= 480 &&
      p.words(p.lines[1], p.text.length()) ==
      q.words(q.lines[1], q.text.length()) {
      return CaptionStyle
    }
  }
  if page == 0 &&
    left == p.line(1) &&
    right == q.line(1) &&
    p.line(0).has_prefix("Proceedings of the ") &&
    p.line(0).contains(", pages ") &&
    p.line(0) == q.line(0) &&
    left_base == right_base &&
    p.line(2) == q.line(2) &&
    p.line(2).length() >= 12 &&
    p.first_block(q, 2) {
    guard day_interval(left) is Some(date) else { return Unconfirmed }
    if day_interval(right) == Some(date) {
      return DateTypography
    }
  }
  Unconfirmed
}

///|
/// Stronger than a normalized match when page starts have moved. Only
/// unambiguous long running prose with identical neighborhood qualifies.
/// Use after ruling out a real heading conflict and an owner change.
pub fn Passage::reset_type(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
) -> Bool {
  let l = printed_words(a.printed())
  let r = printed_words(b.printed())
  if a.last - a.first < 36 ||
    a.last - a.first > 480 ||
    l == r ||
    !same_type(l, r) ||
    !clean_prose(l + " " + r) {
    return false
  }
  let (u, v) = a.shared_flanks(b)
  if u < 144 || v < 144 || u + v < 360 {
    return false
  }
  a.frame_ok(b, 144, old, next)
}
