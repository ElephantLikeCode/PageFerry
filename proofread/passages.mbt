///|
/// A candidate where the same quotation is also surrounded by matching
/// prose. Index is zero-based in the input array. Counts are Unicode
/// scalar values, excluding whitespace, limited to the supplied fields.
/// The marker is a nearby literal such as "(A)", not a section identifier.
#derive(Eq, Debug)
pub struct PassageHint {
  index : Int32
  before : Int32
  after : Int32
  marker : String?
}

///|
/// Evidence for a review list only. A longer match cannot decide whether
/// the original note refers to a figure, a quotation or an author reply.
#derive(Eq, Debug)
pub struct RepeatedPassage {
  marker : String?
  alternatives : Array[PassageHint]
}

///|
fn visible_run(s : String) -> Array[Int32] {
  let chars = []
  for ch in s {
    let u = ch.to_int()
    if !(u is (9 | 10 | 13 | 32 | 160 | 0x2009 | 0x202f | 0x3000)) {
      chars.push(u)
    }
  }
  chars
}

///|
/// Punctuation, numbers, minus signs and printed hyphens must still match.
/// Rule out dot leaders, page numbers and other non-prose runs.
fn adjacent_count(a : Array[Int32], b : Array[Int32], from_end : Bool) -> Int32 {
  let mut n = 0
  let mut letters = 0
  while n < a.length() && n < b.length() {
    let u = a[if from_end { a.length() - 1 - n } else { n }]
    let v = b[if from_end { b.length() - 1 - n } else { n }]
    if u != v {
      break
    }
    if u
      is (65..<=90
      | 97..<=122
      | 0x00c0..<=0x02af
      | 0x0370..<=0x052f
      | 0x3040..<=0x30ff
      | 0x3400..<=0x9fff
      | 0xac00..<=0xd7a3) {
      letters += 1
    }
    n += 1
  }
  if letters >= 12 {
    n
  } else {
    0
  }
}

///|
/// Retain only an actual nearby parenthesized capital followed by space.
/// Return no marker if the field is cut through the opening bracket.
fn passage_marker(text : String) -> String? {
  let mut i = text.length() - 4
  while i >= 0 && i >= text.length() - 256 {
    if text[i].to_int() == 40 &&
      text[i + 1].to_int() is (65..<=90) &&
      text[i + 2].to_int() == 41 &&
      text[i + 3].to_int() is (9 | 10 | 13 | 32 | 160) &&
      (i == 0 || text[i - 1].to_int() is (9 | 10 | 13 | 32 | 160)) {
      return Some(text[i:i + 3].to_owned())
    }
    i -= 1
  }
  None
}

///|
fn readable_context(n : Neighbourhood) -> Bool {
  if n.before.length() > 512 ||
    n.after.length() > 512 ||
    n.selected.is_empty() ||
    n.selected.length() > 680 {
    return false
  }
  for s in [n.before, n.selected, n.after] {
    if !can_read(s, false) {
      return false
    }
    for ch in s {
      if ch.to_int() is (0x061c | 0x200b..<=0x200f | 0x2060 | 0xfeff | 0xfffd) {
        return false
      }
    }
  }
  true
}

///|
/// Find at least two destinations sharing the quotation and 24 non-space
/// characters of adjacent prose on each side. The quotation comparison
/// respects word boundaries and case. It never deletes a printed dash.
/// Distinct destinations must be supplied by the caller, in reading or
/// proposal order. There is no scoring, sorting or automatic selection.
pub fn repeated_passages(
  origin : Neighbourhood,
  candidates : Array[Neighbourhood],
) -> RepeatedPassage? {
  if candidates.length() < 2 ||
    candidates.length() > 12 ||
    !readable_context(origin) {
    return None
  }
  let source = project_lines(origin.selected).text
  if source.is_empty() {
    return None
  }
  let left = visible_run(origin.before)
  let right = visible_run(origin.after)
  if left.length() < 24 || right.length() < 24 {
    return None
  }
  let alternatives : Array[PassageHint] = []
  for index, item in candidates {
    if !readable_context(item) {
      return None
    }
    if project_lines(item.selected).text != source {
      continue
    }
    let before = adjacent_count(left, visible_run(item.before), true)
    if before < 24 {
      continue
    }
    let after = adjacent_count(right, visible_run(item.after), false)
    if after < 24 {
      continue
    }
    alternatives.push({
      index,
      before,
      after,
      marker: passage_marker(item.before),
    })
  }
  if alternatives.length() < 2 {
    return None
  }
  Some({ marker: passage_marker(origin.before), alternatives, })
}
