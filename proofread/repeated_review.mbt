///|
/// A response letter can have its own reference list. Keep this auxiliary
/// signal separate from the normal outline, in which References always
/// closes a section. This can add a warning only, never authorize a move.
struct RepeatedReview {
  outline : ReviewOutline
  trails : Map[(Int32, Int32), Array[ReviewHeading]]
}

///|
/// Look for the same numbered report twice, with a reply in between.
/// The reply must already quote another numbered report. Only a short,
/// uninterrupted list headed References can separate the two quotations.
/// Capture the visible headings so a reader can check that interpretation.
pub fn repeated_reviews(
  pages : FixedArray[FixedArray[String]],
) -> RepeatedReview? {
  guard review_outline(pages) is Some(outline) else { return None }
  let reports : Map[String, ReviewHeading] = Map([])
  let trails = Map([])
  let events = outline.events
  for i in 0..<events.length() {
    let (p, line, part) = events[i]
    if part.response is Some(_) {
      continue
    }
    if part.reviewer is None || part.advice is Some(_) {
      let title = if pages[p].is_empty() {
        ""
      } else {
        heading_key(pages[p][line])
      }
      if !(title is ("references" | "bibliography" | "参考文献")) {
        reports.clear()
      }
      continue
    }
    guard part.reviewer is Some(last) else { continue }
    let previous = reports.get(part.number)
    reports[part.number] = last
    guard previous is Some(original) else { continue }
    if i < 2 || p - original.page > 32 {
      continue
    }
    let (q, row, boundary) = events[i - 1]
    let (_, _, quoted) = events[i - 2]
    guard quoted.response is Some(parent) else { continue }
    guard quoted.reviewer is Some(earlier) else { continue }
    if quoted.advice is Some(_) ||
      quoted.number == part.number ||
      boundary.response is Some(_) ||
      boundary.reviewer is Some(_) ||
      pages[q].is_empty() ||
      p - q > 3 ||
      q - earlier.page > 8 ||
      parent.page < original.page ||
      heading_key(original.literal) != heading_key(last.literal) {
      continue
    }
    let raw = pages[q][row]
    if !(heading_key(raw) is ("references" | "bibliography" | "参考文献")) {
      continue
    }
    let stop = { page: q, line: row, literal: raw.trim().to_owned(), }
    trails[(p, line)] = [original, parent, earlier, stop, last]
  }
  Some({ outline, trails, })
}

///|
/// The returned addresses are zero based. They expire at the next
/// independent heading, on an unreadable page or after five pages.
pub fn RepeatedReview::headings(
  self : RepeatedReview,
  page : Int32,
  line : Int32,
) -> Array[ReviewHeading] {
  guard self.outline.context(page, line) is Some(current) else { return [] }
  guard current.reviewer is Some(h) else { return [] }
  if current.response is Some(_) ||
    current.advice is Some(_) ||
    page - h.page > 5 {
    return []
  }
  guard self.trails.get((h.page, h.line)) is Some(lines) else { return [] }
  lines.copy()
}
