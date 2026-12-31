///|
/// Printed title and its address in the original edition. Both numbers
/// are zero based. Use the literal as a label, never as markup.
#derive(Eq, Debug)
pub struct ReviewHeading {
  page : Int32
  line : Int32
  literal : String
}

///|
priv struct ReadingPart {
  reports : ReviewHeading?
  response : ReviewHeading?
  advice : ReviewHeading?
  reviewer : ReviewHeading?
  number : String
}

///|
/// An outline for comparing a public report with quotations in a reply.
/// Only whole, standalone lines are inspected. This is evidence of a
/// boundary, not a test of who wrote a particular sentence.
struct ReviewOutline {
  events : Array[(Int32, Int32, ReadingPart)]
  lists : Map[Int32, ReviewHeading]
  counts : Array[Int32]
}

///|
/// A change is a reason for human review. NoChange cannot be used to
/// authorize a placement. There may be unrecognised or missing titles.
#derive(Eq, Debug)
pub(all) enum ReviewChange {
  NoChange
  EnteredResponse
  LeftResponse
  ChangedReviewer
  ChangedAdvice
}

///|
fn no_part() -> ReadingPart {
  { reports: None, response: None, advice: None, reviewer: None, number: "", }
}

///|
/// Return a reviewer number only for a complete heading, never for a
/// sentence that begins with an address such as "Reviewer #2 asks ...".
fn numbered_review(key : String) -> (String, Bool)? {
  for start in ["reviewer", "referee", "审稿人", "评审人"] {
    if !key.has_prefix(start[:]) {
      continue
    }
    let suffix = key[start.length():].trim()
    if suffix.is_empty() {
      return None
    }
    let part = if suffix.has_prefix("#") || suffix.has_prefix("＃") {
      suffix[1:].trim()
    } else {
      suffix
    }
    let mut n = 0
    for c in part {
      if !(c.to_int() is (48..<=57)) {
        break
      }
      n += 1
    }
    if n == 0 || n > 3 || part[0] == '0' {
      return None
    }
    let number = part[:n].to_owned()
    let rest = part[n:].trim()
    if rest.is_empty() {
      return Some((number, false))
    }
    if rest.length() < 3 ||
      !((rest[0] == '(' && rest[rest.length() - 1] == ')') ||
      (rest[0] == '（' && rest[rest.length() - 1] == '）')) {
      return None
    }
    match rest[1:rest.length() - 1].trim().to_owned() {
      "public review"
      | "public reviews"
      | "公开评审"
      | "公开评审意见" => return Some((number, false))
      "recommendations for the authors"
      | "recommendations for authors"
      | "recommendations to the authors"
      | "给作者的建议" => return Some((number, true))
      _ => return None
    }
  }
  None
}

///|
/// Text resembling a short title may contain formatting controls.
/// Do not pass those strings to another user interface as evidence.
fn review_title(line : String) -> Bool {
  if line.length() < 2 || line.length() > 92 {
    return false
  }
  for c in line {
    if c.to_int()
      is (0..<=31
      | 127..<=159
      | 0x061c
      | 0x200b..<=0x200f
      | 0x2028..<=0x202e
      | 0x2066..<=0x2069
      | 0xfeff
      | 0xfffd) {
      return false
    }
  }
  true
}

///|
/// Only a complete address is evidence. A sentence mentioning an
/// author's response, a date or a manuscript number is not a heading.
fn addressed_reply(key : String) -> String? {
  for
    prefix in [
      "response to ", "reply to ", "response to the ", "reply to the ", "author response to ",
      "authors' response to ", "authors’ response to ", "point-by-point response to ",
      "回复", "答复",
    ] {
    if key.has_prefix(prefix[:]) &&
      numbered_review(key[prefix.length():].trim().to_owned())
      is Some((n, false)) {
      return Some(n)
    }
  }
  for suffix in ["的回复", "的答复", "的回应"] {
    if key.has_prefix("对") &&
      key.has_suffix(suffix[:]) &&
      key.length() > suffix.length() + 1 &&
      numbered_review(key[1:key.length() - suffix.length()].trim().to_owned())
      is Some((n, false)) {
      return Some(n)
    }
  }
  None
}

///|
fn ReadingPart::next(self : ReadingPart, name : ReviewHeading) -> ReadingPart? {
  let key = heading_key(name.literal)
  match key {
    "author response"
    | "author responses"
    | "authors' response"
    | "authors’ response"
    | "author reply"
    | "authors' reply"
    | "authors’ reply"
    | "response to reviewers"
    | "response to the reviewers"
    | "authors' response to reviewers"
    | "authors’ response to reviewers"
    | "authors' response to the reviewers"
    | "authors’ response to the reviewers"
    | "reply to reviewers"
    | "reply to the reviewers"
    | "response by the authors"
    | "point-by-point response to reviewers"
    | "point-by-point response to the reviewers"
    | "point-by-point response"
    | "rebuttal"
    | "作者回复"
    | "作者答复"
    | "作者回应"
    | "对审稿意见的回复"
    | "对审稿意见的答复"
    | "回复审稿人" =>
      Some({
        reports: None,
        response: Some(name),
        advice: None,
        reviewer: None,
        number: "",
      })
    "recommendations for the authors"
    | "recommendations for authors"
    | "recommendations to the authors"
    | "给作者的建议" =>
      Some({
        reports: None,
        response: self.response,
        advice: Some(name),
        reviewer: None,
        number: "",
      })
    "public reviews" | "public review" | "公开评审意见" =>
      // A heading for quoted public reviews cannot close an author reply.
      Some({
        reports: if self.response is None {
          Some(name)
        } else {
          None
        },
        response: self.response,
        advice: None,
        reviewer: None,
        number: "",
      })
    "references"
    | "bibliography"
    | "参考文献"
    | "editors"
    | "编辑决定"
    | "editorial decision"
    | "decision letter" => Some(no_part())
    _ =>
      if addressed_reply(key) is Some(number) {
        Some({
          reports: None,
          response: Some(name),
          advice: None,
          reviewer: Some(name),
          number,
        })
      } else if numbered_review(key) is Some((number, advice)) {
        let parent = if advice && self.advice is None {
          Some(name)
        } else {
          self.advice
        }
        Some({
          reports: if parent is None {
            self.reports
          } else {
            None
          },
          response: self.response,
          advice: parent,
          reviewer: Some(name),
          number,
        })
      } else if named_section(key) {
        Some(no_part())
      } else {
        None
      }
  }
}

///|
/// Index the headings once, in reading order. Each entry in pages is one
/// physical page. Inside it, keep a slot for every line. Passing "" for a
/// body line is fine. A page with no selectable text is a hard boundary.
/// Empty books and inputs exceeding 4,096 pages, 200,000 lines, or
/// 4,096 recognised events produce no outline.
pub fn review_outline(pages : FixedArray[FixedArray[String]]) -> ReviewOutline? {
  if pages.is_empty() || pages.length() > 4096 {
    return None
  }
  let events = []
  let lists : Map[Int32, ReviewHeading] = Map([])
  let counts = []
  let mut previous = no_part()
  let mut budget = 200000
  for page in 0..<pages.length() {
    let rows = pages[page]
    budget -= rows.length()
    if budget < 0 {
      return None
    }
    counts.push(rows.length())
    if rows.is_empty() {
      previous = no_part()
      events.push((page, 0, previous))
      continue
    }
    for line in 0..<rows.length() {
      let literal = rows[line]
      if !review_title(literal) {
        continue
      }
      let title = { page, line, literal: literal.trim().to_owned(), }
      if previous.next(title) is Some(part) {
        // A reference list still ends this section for matching. Its outer
        // reviewer is only evidence for deferring a proposed transfer.
        match heading_key(title.literal) {
          "references" | "bibliography" | "参考文献" =>
            lists[events.length()] = title
          _ => ()
        }
        previous = part
        events.push((page, line, part))
        if events.length() > 4096 {
          return None
        }
      }
    }
  }
  if events.length() > 4096 {
    return None
  }
  Some({ events, counts, lists, })
}

///|
fn ReviewOutline::event_at(
  self : ReviewOutline,
  page : Int32,
  line : Int32,
) -> Int32? {
  if page < 0 ||
    page >= self.counts.length() ||
    line < 0 ||
    line >= self.counts[page] {
    return None
  }
  let mut low = 0
  let mut high = self.events.length()
  while low < high {
    let mid = (low + high) / 2
    let (p, l, _) = self.events[mid]
    if p < page || (p == page && l <= line) {
      low = mid + 1
    } else {
      high = mid
    }
  }
  Some(low - 1)
}

///|
fn ReviewOutline::context(
  self : ReviewOutline,
  page : Int32,
  line : Int32,
) -> ReadingPart? {
  guard self.event_at(page, line) is Some(i) else { return None }
  if i < 0 {
    return Some(no_part())
  }
  let (_, _, part) = self.events[i]
  Some(part)
}

///|
/// Locate a bibliography directly under a printed, numbered reviewer.
/// Its contents can be quoted in an author response. These two labels
/// are context only. They never establish an eligible reading section.
pub fn ReviewOutline::reviewer_list(
  self : ReviewOutline,
  page : Int32,
  line : Int32,
) -> Array[ReviewHeading] {
  guard self.event_at(page, line) is Some(i) && i > 0 else { return [] }
  let (p, l, _) = self.events[i]
  guard self.lists.get(i) is Some(list) else { return [] }
  if page == p && line == l {
    return []
  }
  let (_, _, parent) = self.events[i - 1]
  guard parent.reviewer is Some(reviewer) else { return [] }
  if parent.advice is Some(_) ||
    parent.reviewer == parent.response ||
    parent.number.is_empty() {
    return []
  }
  [reviewer, list]
}

///|
/// Parent before child. A quote of Reviewer 2 in a response can have
/// the same innermost title as a free-standing review on an earlier page.
pub fn ReviewOutline::headings(
  self : ReviewOutline,
  page : Int32,
  line : Int32,
) -> Array[ReviewHeading] {
  guard self.context(page, line) is Some(part) else { return [] }
  let out = []
  if part.reports is Some(h) {
    out.push(h)
  }
  if part.response is Some(h) {
    out.push(h)
  }
  if part.advice is Some(h) {
    out.push(h)
  }
  if part.reviewer is Some(h) &&
    part.reviewer != part.advice &&
    part.reviewer != part.response {
    out.push(h)
  }
  out
}

///|
/// Compare the first marked line of each passage. Addressing is zero
/// based. Invalid addresses yield None. A missing heading alone does
/// not prove the location wrong. The caller remains in charge of review.
pub fn ReviewOutline::change(
  self : ReviewOutline,
  page : Int32,
  line : Int32,
  revised : ReviewOutline,
  next_page : Int32,
  next_line : Int32,
) -> ReviewChange? {
  guard self.context(page, line) is Some(a) else { return None }
  guard revised.context(next_page, next_line) is Some(b) else { return None }
  if a.response is None && b.response is Some(_) {
    return Some(EnteredResponse)
  }
  if a.response is Some(_) && b.response is None {
    return Some(LeftResponse)
  }
  if (a.advice is None) != (b.advice is None) {
    return Some(ChangedAdvice)
  }
  if a.number != "" && b.number != "" && a.number != b.number {
    return Some(ChangedReviewer)
  }
  Some(NoChange)
}

///|
/// Coarse section labels for a chooser with more than one printed copy.
/// A reviewer's name inside a reply is still part of the response. The
/// label describes the section, not the speaker or a proof of authorship.
#derive(Eq, Debug)
pub(all) enum ReviewSection {
  ReportText
  ReplyText
  AdviceText
}

///|
/// Unknown titles have no label. A label is never a reason to accept a
/// candidate. Use change to compare the two actual reading locations.
pub fn ReviewOutline::section(
  self : ReviewOutline,
  page : Int32,
  line : Int32,
) -> ReviewSection? {
  guard self.context(page, line) is Some(part) else { return None }
  if part.response is Some(_) {
    return Some(ReplyText)
  }
  if part.advice is Some(_) {
    return Some(AdviceText)
  }
  if part.reviewer is Some(_) || part.reports is Some(_) {
    return Some(ReportText)
  }
  None
}
