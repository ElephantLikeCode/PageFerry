///|
/// A proposed relocation is only one part of the evidence. Both pages
/// also need an isolated label sequence and unchanged neighbouring text.
#derive(FromJson)
pub(all) struct MovedPage {
  page : Int32
  start : Int32
  boundary : Int32
  units : Int32
  label : String
  printed : String
  words : String
  opening : String
  closing : String
}

///|
/// Distant digit substitutions are a narrow allowance for reprinting an
/// otherwise identical page. The quote and both immediate flanks have
/// stricter, independent exact comparisons.
pub fn page_words(a : String, b : String) -> Bool {
  if a.length() == 0 || a.length() != b.length() || a.length() > 18000 {
    return false
  }
  let mut digits = 0
  for i in 0..<a.length() {
    if a[i] != b[i] {
      if !(a[i].to_int() is (48..<=57)) || !(b[i].to_int() is (48..<=57)) {
        return false
      }
      digits += 1
      if digits > 4 {
        return false
      }
    }
  }
  true
}

///|
fn moved_label(p : MovedPage) -> Bool {
  p.page >= 2 &&
  p.page <= 9996 &&
  p.units >= 620 &&
  p.start >= 216 &&
  p.start < p.units &&
  p.boundary > 0 &&
  p.boundary <= 4 &&
  p.printed == (p.page + 1).to_string() &&
  (p.label == "" || p.label == p.printed)
}

///|
/// Compare the text of a shifted physical sheet. The boundaries exclude
/// the opening page label, so the transition from 9 to 10 is admissible.
pub fn moved_page(a : MovedPage, b : MovedPage) -> Bool {
  a.page != b.page &&
  moved_label(a) &&
  moved_label(b) &&
  a.start - a.boundary == b.start - b.boundary &&
  a.opening != "" &&
  a.opening == b.opening &&
  a.closing != "" &&
  a.closing == b.closing &&
  page_words(a.words, b.words)
}

///|
/// Location and identity of a candidate abstract on the first sheet.
/// Use the same line boundaries and normalized offsets as the text matcher.
pub struct AbstractSite {
  offset : Int32
  position : Int32
  preceding : String
  stamp : String
  first : String
  second : String
  heading : String
}

///|
/// Lines contain displayed text. Breaks contain the corresponding starts
/// in the searchable text. Include at most the first thirty complete lines
/// and one further boundary. Fail closed on ambiguous section headings.
pub fn abstract_site(
  stamp : String,
  lines : FixedArray[String],
  breaks : FixedArray[Int32],
  start : Int32,
  end : Int32,
) -> AbstractSite? {
  let n = lines.length()
  if n < 4 ||
    n > 30 ||
    breaks.length() <= n ||
    breaks[0] != 0 ||
    start < 0 ||
    end <= start ||
    stamp == "" {
    return None
  }
  let j = if lines[0] == stamp {
    0
  } else if lines[1] == stamp {
    1
  } else {
    return None
  }
  if n <= j + 3 {
    return None
  }
  let mut at = -1
  for i in 0..<n {
    if breaks[i + 1] <= breaks[i] {
      return None
    }
    if breaks[i + 1] > start {
      break
    }
    if i >= j + 3 && (lines[i] == "Abstract" || lines[i] == "ABSTRACT") {
      if at >= 0 {
        return None
      }
      at = i
    }
  }
  if at < 0 || start - breaks[at + 1] < 96 || end - breaks[at + 1] > 2700 {
    return None
  }
  Some({
    offset: breaks[at + 1],
    position: j,
    stamp,
    preceding: if j == 1 {
      lines[0]
    } else {
      ""
    },
    first: lines[j + 1],
    second: lines[j + 2],
    heading: lines[at],
  })
}

///|
/// The publication identifier comes from a separate, visually checked
/// stamp. A line that merely looks like a publication date is not proof.
pub fn verify_abstract(
  a : AbstractSite,
  b : AbstractSite,
  old_id : String,
  new_id : String,
  old_lead : String,
  new_lead : String,
) -> EditionChange? {
  if old_id == "" ||
    old_id != new_id ||
    a.position != b.position ||
    a.preceding != b.preceding ||
    !abstract_record(
      a.first,
      a.second,
      b.first,
      b.second,
      a.heading,
      b.heading,
      old_lead,
      new_lead,
    ) {
    return None
  }
  edition_change(a.stamp, b.stamp)
}
