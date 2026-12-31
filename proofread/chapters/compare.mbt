///|
/// A location and its neighbouring print. Supply all literal candidates,
/// in their original order. The evidence must come from the same document
/// as the location. The library does not parse PDF bytes.
pub(all) struct Reading {
  place : Place
  words : @reading.Neighbourhood
}

///|
/// A comparison for a reader who wishes to stay in the original section.
/// An entry is never an instruction to accept, move or export a note.
#derive(Eq, Debug)
pub struct Comparison {
  index : Int32
  before : Int32
  after : Int32
  together : Bool
}

///|
fn fold(s : String, limit : Int32) -> Array[Int32]? {
  if s.length() > limit {
    return None
  }
  let out = []
  let mut space = false
  for c in s {
    match c.to_int() {
      9 | 10 | 13 | 32 | 160 | 0x2009 | 0x202f | 0x3000 =>
        space = !out.is_empty()
      0..<=31
      | 127..<=159
      | 0x061c
      | 0x200b..<=0x200f
      | 0x2028..<=0x202e
      | 0x2060..<=0x206f
      | 0xd800..<=0xdfff
      | 0xfeff
      | 0xfffd => return None
      value => {
        if space {
          out.push(32)
        }
        out.push(value)
        space = false
      }
    }
  }
  Some(out)
}

///|
fn letter(c : Int32) -> Bool {
  c
  is (65..<=90
  | 97..<=122
  | 0xc0..<=0x2af
  | 0x370..<=0x52f
  | 0x3040..<=0x30ff
  | 0x3400..<=0x9fff
  | 0xac00..<=0xd7a3)
}

///|
/// Ignore a line feed in place of ordinary spacing but keep the spaces
/// between words. "a part" must not acquire the meaning of "apart".
fn side(a : String, b : String, left : Bool) -> (Int32, Int32)? {
  guard fold(a, 512) is Some(x) else { return None }
  guard fold(b, 512) is Some(y) else { return None }
  let mut count = 0
  let mut letters = 0
  for k in 0..<x.length().min(y.length()) {
    let c = x[if left { x.length() - 1 - k } else { k }]
    let d = y[if left { y.length() - 1 - k } else { k }]
    if c != d {
      break
    }
    if c != 32 {
      count += 1
    }
    if letter(c) {
      letters += 1
    }
  }
  Some((count, letters))
}

///|
/// Compare one source with up to twelve exact locations. A missing or
/// conflicting reviewer number, a section interrupted inside an answer,
/// an unknown location, or two plausible copies in the same section
/// cannot join the group. Always check that the candidate is printable
/// and its destination available before offering a reversible confirmation.
pub fn corresponding(first : Reading, options : Array[Reading]) -> Comparison? {
  if options.is_empty() ||
    options.length() > 12 ||
    first.place.part == AfterReply ||
    first.place.reviewer.is_empty() {
    return None
  }
  guard fold(first.words.selected, 680) is Some(original) else { return None }
  let mut letters = 0
  for c in original {
    if letter(c) {
      letters += 1
    }
  }
  if letters < 12 {
    return None
  }
  let mut match_at = -1
  for i, v in options {
    if v.place.part == AfterReply {
      return None
    }
    guard fold(v.words.selected, 680) is Some(selected) else { return None }
    if selected != original {
      return None
    }
    if first.place.part != v.place.part {
      continue
    }
    if match_at >= 0 || v.place.reviewer != first.place.reviewer {
      return None
    }
    match_at = i
  }
  if match_at < 0 {
    return None
  }
  let next = options[match_at].words
  guard side(first.words.before, next.before, true) is Some((before, l)) else {
    return None
  }
  guard side(first.words.after, next.after, false) is Some((after, r)) else {
    return None
  }
  let together = letters >= 20 && l >= 12 && r >= 12 && before + after >= 48
  Some({ index: match_at, before, after, together, })
}

///|
/// Range in the caller's own page text. End is exclusive.
pub(all) struct Region {
  page : Int32
  start : Int32
  end : Int32
}

///|
/// Return true for every region that intersects another. Include prior
/// writes in this array as well as tentative choices. Adjacent ranges
/// are disjoint. Invalid input prevents the caller from forming a group.
pub fn intersections(items : Array[Region]) -> FixedArray[Bool]? {
  if items.length() > 32768 {
    return None
  }
  for r in items {
    if r.page < 0 || r.start < 0 || r.end <= r.start {
      return None
    }
  }
  let order = Array::makei(items.length(), i => i)
  order.sort_by((i, j) => {
    let a = items[i]
    let b = items[j]
    if a.page != b.page {
      a.page.compare(b.page)
    } else {
      a.start.compare(b.start)
    }
  })
  let out = FixedArray::make(items.length(), false)
  let mut farthest = -1
  for i in order {
    let b = items[i]
    if farthest < 0 ||
      items[farthest].page != b.page ||
      items[farthest].end <= b.start {
      farthest = i
    } else {
      out[farthest] = true
      out[i] = true
      // Any other active interval already crossed a predecessor or was
      // marked when a later interval became the farthest reaching one.
      if b.end > items[farthest].end {
        farthest = i
      }
    }
  }
  Some(out)
}
