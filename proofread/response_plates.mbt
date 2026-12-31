///|
/// In a response letter an appendix can contain tables, followed by a
/// quotation headed "Reviewer #2". The main outline stops at Appendix.
/// Keep this second, stricter signal separate from the main outline.
/// It can request a check only. It cannot establish where a note belongs.
struct ResponsePlates {
  events : Array[(Int32, Int32, Array[ReviewHeading])]
  sizes : FixedArray[Int32]
}

///|
/// Only a whole numbered caption counts. A reference to a figure in prose
/// and a conventional "Figure 3" caption both lack this evidence.
fn response_caption(key : String) -> Bool {
  for
    stem in [
      "author response image ", "author response table ", "author response figure ",
    ] {
    if !key.has_prefix(stem[:]) {
      continue
    }
    let tail = key[stem.length():]
    let end = tail.length() - (if tail.has_suffix(".") { 1 } else { 0 })
    if end < 1 || end > 3 || tail[0] == '0' {
      return false
    }
    for i in 0..<end {
      if !(tail[i].to_int() is (48..<=57)) {
        return false
      }
    }
    return true
  }
  false
}

///|
/// Record an exceptional sequence only after seeing an explicit response,
/// an appendix, two different numbered response plates on different pages
/// and a subsequent numbered reviewer. Interpret lines in reading order.
/// Missing pages and independent sections stop the inference. A page and
/// line are always zero based. Bounds match review_outline.
pub fn response_plates(
  pages : FixedArray[FixedArray[String]],
) -> ResponsePlates? {
  if pages.is_empty() || pages.length() > 4096 {
    return None
  }
  let events = []
  let sizes = FixedArray::make(pages.length(), 0)
  let mut budget = 200000
  let mut part = no_part()
  let mut reply : ReviewHeading? = None
  let mut appendix : ReviewHeading? = None
  let mut first : ReviewHeading? = None
  let mut second : ReviewHeading? = None
  let mut in_effect = false
  for p in 0..<pages.length() {
    let lines = pages[p]
    budget -= lines.length()
    if budget < 0 {
      return None
    }
    sizes[p] = lines.length()
    if lines.is_empty() {
      part = no_part()
      reply = None
      if in_effect {
        events.push((p, 0, []))
        in_effect = false
      }
      continue
    }
    for i in 0..<lines.length() {
      let raw = lines[i]
      if !review_title(raw) {
        continue
      }
      let key = heading_key(raw)
      let at = { page: p, line: i, literal: raw.trim().to_owned(), }
      if reply is Some(_) && response_caption(key) {
        if first is Some(one) {
          if second is None && one.page < p && heading_key(one.literal) != key {
            second = Some(at)
          }
        } else {
          first = Some(at)
        }
        continue
      }
      guard part.next(at) is Some(next) else { continue }
      let before = part
      part = next
      if in_effect {
        events.push((p, i, []))
        in_effect = false
      }
      if key == "appendix" && before.response is Some(parent) {
        reply = Some(parent)
        appendix = Some(at)
        first = None
        second = None
      } else if numbered_review(key) is Some(_) {
        if reply is Some(parent) &&
          appendix is Some(boundary) &&
          first is Some(one) &&
          second is Some(two) &&
          p - parent.page <= 32 &&
          p - two.page <= 8 &&
          two.page >= boundary.page {
          events.push((p, i, [parent, boundary, one, two, at]))
          in_effect = true
        }
      } else {
        reply = None
      }
      if events.length() > 4096 {
        return None
      }
    }
  }
  if events.length() > 4096 {
    return None
  }
  Some({ events, sizes, })
}

///|
/// Return the five printed lines supporting a warning, from the response
/// heading to the numbered reviewer. Do not use them as a replacement
/// for the original outline. The reader must decide which copy to use.
pub fn ResponsePlates::headings(
  self : ResponsePlates,
  page : Int32,
  line : Int32,
) -> Array[ReviewHeading] {
  if page < 0 ||
    page >= self.sizes.length() ||
    line < 0 ||
    line >= self.sizes[page] {
    return []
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
  if low == 0 {
    return []
  }
  let (_, _, labels) = self.events[low - 1]
  if labels.length() != 5 ||
    page - labels[4].page > 5 ||
    page - labels[3].page > 8 {
    return []
  }
  labels.copy()
}
