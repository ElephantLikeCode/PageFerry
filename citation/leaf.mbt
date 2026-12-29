///|
/// Read an event number from a typeset ordinal. This is deliberately
/// separate from the year-based imprint parser: a meeting number gives
/// no evidence of the calendar year or the length of a volume.
fn meeting_number(label : StringView) -> Int32? {
  let end = label.length() - 2
  if end < 1 || end > 3 {
    return None
  }
  guard positive(label[:end], 3) is Some(n) else { return None }
  let suffix = if n % 100 >= 11 && n % 100 <= 13 {
    "th"
  } else {
    match n % 10 {
      1 => "st"
      2 => "nd"
      3 => "rd"
      _ => "th"
    }
  }
  if label[end:] == suffix[:] {
    Some(n)
  } else {
    None
  }
}

///|
/// Only the two narrowly defined page ranges below can request the
/// expensive physical page-number check. The rest of the heading,
/// including any series, track and volume number, must stay verbatim.
pub fn bound_heading(line : String) -> Imprint? {
  if imprint(line) is Some(item) {
    return Some(item)
  }
  let prefix = "Proceedings of the "
  let sep = ", pages "
  if line.length() > 306 || !line.has_prefix(prefix[:]) {
    return None
  }
  guard line[prefix.length():].split_once(" ") is Some((label, title)) else {
    return None
  }
  guard meeting_number(label) is Some(_) else { return None }
  guard title.rev_find(sep[:]) is Some(at) else { return None }
  let name = title[:at]
  if !name.has_prefix("Annual Meeting of the ") ||
    name.length() < 30 ||
    name.length() > 165 ||
    name.contains(sep[:]) {
    return None
  }
  let tail = title[at + sep.length():]
  let span = match tail.split_once("–") {
    None => tail.split_once("-")
    Some(pair) => Some(pair)
  }
  guard span is Some((low, high)) else { return None }
  guard positive(low, 7) is Some(first) else { return None }
  guard positive(high, 7) is Some(last) else { return None }
  if first >= last {
    return None
  }
  Some({ volume: line[:line.length() - tail.length()].to_owned(), first, last, })
}

///|
/// A typesetter can leave a trailing comma, or print the year once in
/// the date and again in its own field. This must never hide a changed
/// year, changed day, copyright owner or a new qualifier.
fn bound_calendar(line : String) -> (Int32, Int32, String)? {
  if line.length() < 20 || line.length() > 200 {
    return None
  }
  guard line.split_once(", ") is Some((dates, rest)) else { return None }
  guard rest.split_once(" ©") is Some((y, right)) else { return None }
  if y.length() < 4 || year(y[:4]) is None {
    return None
  }
  let label = y[:4].to_owned()
  if y.length() != 4 &&
    y[4:] != "," &&
    y[4:] != "." &&
    y.to_owned() != label + ", " + label {
    return None
  }
  let owner = if right.has_prefix(" ") { right[1:] } else { right }
  if !owner.has_prefix(label[:]) {
    return None
  }
  let normalized = dates.to_owned() + ", " + label + " ©" + owner.to_owned()
  conference_stamp(normalized)
}

///|
/// Check the entire physical opening, including line breaks between
/// the title, authors, captions and text. A matching local quotation
/// on its own cannot establish their identity. Footers must be the last
/// logical lines in this proof, even when the geometry test on its own
/// could find an out-of-order folio elsewhere.
fn Passage::same_leaf_body(
  a : Passage,
  b : Passage,
  front : Int32,
  other : Int32,
) -> Bool {
  let p = a.page
  let q = b.page
  let last = p.lines.length() - 1
  if last < 8 ||
    last > 900 ||
    q.lines.length() != p.lines.length() ||
    p.text.length() > 24000 ||
    q.text.length() > 24000 ||
    p.raw.length() > 64000 ||
    q.raw.length() > 64000 ||
    p.line(last) != front.to_string() ||
    q.line(last) != other.to_string() {
    return false
  }
  let x = p.lines[2]
  let y = q.lines[2]
  if p.lines[last] - x < 600 ||
    p.line(2).length() < 18 ||
    a.first - x < 96 ||
    p.lines[last] - a.last < 96 ||
    a.first - x != b.first - y ||
    a.last - x != b.last - y {
    return false
  }
  for i in 3..<=last {
    if p.lines[i] - x != q.lines[i] - y {
      return false
    }
  }
  p.text[x:p.lines[last]] == q.text[y:q.lines[last]] &&
  p.raw[p.starts[x]:p.starts[p.lines[last]]].trim() ==
  q.raw[q.starts[y]:q.starts[q.lines[last]]].trim()
}

///|
/// A new page count or a different starting folio is acceptable only
/// when independently measured on the first and last five sheets of
/// each book. This additional path requires a fully unchanged first page
/// body and a unique two-sided frame. It cannot replace a different
/// section title with a similarly worded passage.
pub fn Passage::bound_leaf(
  a : Passage,
  b : Passage,
  old : PassageIndex,
  next : PassageIndex,
  n : Int32,
  m : Int32,
  front_a : Int32,
  back_a : Int32,
  front_b : Int32,
  back_b : Int32,
  left : FixedArray[Double],
  right : FixedArray[Double],
) -> Bool {
  let p = a.page
  let q = b.page
  let size = a.last - a.first
  if size < 6 ||
    size > 700 ||
    !a.same_leaf_body(b, front_a, front_b) ||
    (p.line(0) == q.line(0) && p.line(1) == q.line(1)) {
    return false
  }
  guard bound_heading(p.line(0)) is Some(u) else { return false }
  guard bound_heading(q.line(0)) is Some(v) else { return false }
  if u.volume != v.volume ||
    !complete_range(u, n, front_a, back_a) ||
    !complete_range(v, m, front_b, back_b) {
    return false
  }
  guard bound_calendar(p.line(1)) is Some(stamp) else { return false }
  if bound_calendar(q.line(1)) != Some(stamp) {
    return false
  }
  // In a year-labelled issue, one more cross-check is available.
  let start = "Proceedings of the ".length()
  if year(u.volume[start:start + 4]) is Some(_) &&
    !stamp.2.has_prefix(u.volume[start:start + 4]) {
    return false
  }
  if size < 18 && !a.anchor_grid(b, left, right) {
    return false
  }
  if a.key() != b.key() ||
    a.printed() != b.printed() ||
    !a.clean_edges(96, 96) ||
    !b.clean_edges(96, 96) {
    return false
  }
  let frame = p.text[a.first - 96:a.last + 96].to_owned()
  old.classify(frame) == Unique && next.classify(frame) == Unique
}
