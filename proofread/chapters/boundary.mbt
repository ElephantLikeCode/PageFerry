///|
/// A paper can contain a complete review, including its bibliography,
/// inside a response. Keep the enclosing reply separate from the nearest
/// heading. An interrupted chain can veto a batch, never authorise one.
#derive(Eq, Debug)
pub(all) enum Part {
  Report
  Reply
  AfterReply
}

///|
#derive(Eq, Debug)
pub struct Place {
  part : Part
  reviewer : String
  titles : Array[@reading.ReviewHeading]
}

///|
priv struct Anchor {
  page : Int32
  line : Int32
  title : @reading.ReviewHeading?
}

///|
/// Page and physical line numbers are zero based. Empty pages interrupt
/// continuity. Never fabricate a title across a gap in the extracted text.
struct Chapters {
  outline : @reading.ReviewOutline
  anchors : Array[Anchor]
  sizes : Array[Int32]
}

///|
fn key(text : String) -> String {
  let value = text.trim().to_owned().to_lower()
  if value.has_suffix(":") || value.has_suffix("：") {
    value[:value.length() - 1].trim().to_owned()
  } else {
    value
  }
}

///|
fn whole_reply(s : String) -> Bool {
  match key(s) {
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
    | "回复审稿人" => true
    _ => false
  }
}

///|
/// Read the number only from a line the full outline already recognises
/// as a heading. Digits in body text and review quotations are immaterial.
fn reviewer(heads : Array[@reading.ReviewHeading]) -> String {
  if heads.is_empty() {
    return ""
  }
  let s = key(heads[heads.length() - 1].literal)
  for prefix in ["reviewer", "referee", "审稿人", "评审人"] {
    if !s.has_prefix(prefix[:]) {
      continue
    }
    let rest = s[prefix.length():].trim()
    let num = if rest.has_prefix("#") || rest.has_prefix("＃") {
      rest[1:].trim()
    } else {
      rest
    }
    let mut n = 0
    while n < num.length() && num[n].to_int() is (48..<=57) {
      n += 1
    }
    if n > 0 && n <= 3 && num[0] != '0' {
      return num[:n].to_owned()
    }
  }
  ""
}

///|
/// Build from entire printed lines. An empty string skips a body line
/// without moving subsequent indices. Retain empty pages as empty arrays.
/// A second copy of the same reviewer heading is not a section boundary.
pub fn chapters(pages : FixedArray[FixedArray[String]]) -> Chapters? {
  guard @reading.review_outline(pages) is Some(outline) else { return None }
  let anchors = []
  let sizes = []
  let mut in_answer = false
  for page in 0..<pages.length() {
    let rows = pages[page]
    sizes.push(rows.length())
    if rows.is_empty() && in_answer {
      anchors.push({ page, line: 0, title: None, })
      in_answer = false
    }
    for line in 0..<rows.length() {
      let t = rows[line]
      if t.length() < 2 || t.length() > 92 {
        continue
      }
      if whole_reply(t) {
        let titles = outline.headings(page, line)
        // The outline rejects controls and malformed headings.
        if !titles.is_empty() &&
          titles[0].page == page &&
          titles[0].line == line &&
          outline.section(page, line) is Some(ReplyText) {
          anchors.push({ page, line, title: Some(titles[0]), })
          in_answer = true
        }
      } else if in_answer {
        match key(t) {
          "editors"
          | "editorial decision"
          | "decision letter"
          | "编辑决定" => {
            anchors.push({ page, line, title: None, })
            in_answer = false
          }
          _ => ()
        }
      }
    }
  }
  Some({ outline, anchors, sizes, })
}

///|
fn Chapters::preceding(
  self : Chapters,
  page : Int32,
  line : Int32,
) -> @reading.ReviewHeading? {
  let mut lo = 0
  let mut hi = self.anchors.length()
  while lo < hi {
    let mid = (lo + hi) / 2
    let h = self.anchors[mid]
    if h.page < page || (h.page == page && h.line <= line) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  if lo == 0 {
    None
  } else {
    self.anchors[lo - 1].title
  }
}

///|
/// AfterReply describes a printed address, not the speaker. In particular
/// an intervening References section can clear the local review heading.
/// Earlier evidence remains useful for checking a suspicious placement.
pub fn Chapters::place(self : Chapters, page : Int32, line : Int32) -> Place? {
  if page < 0 ||
    page >= self.sizes.length() ||
    line < 0 ||
    line >= self.sizes[page] {
    return None
  }
  let segment = self.outline.section(page, line)
  let names = self.outline.headings(page, line)
  let number = reviewer(names)
  if segment is Some(ReplyText) {
    return Some({ part: Reply, reviewer: number, titles: names, })
  }
  if self.preceding(page, line) is Some(reply) {
    let titles = [reply]
    for n in names {
      titles.push(n)
    }
    return Some({ part: AfterReply, reviewer: "", titles, })
  }
  if segment is Some(ReportText) {
    return Some({ part: Report, reviewer: number, titles: names, })
  }
  None
}

///|
/// Both directions matter. A note made on an author's quotation should
/// not quietly move to a review when the quotation disappears.
pub fn needs_check(first : Place, last : Place) -> Bool {
  (first.part == Report) != (last.part == Report)
}
