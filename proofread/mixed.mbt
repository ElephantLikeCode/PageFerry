///|
/// Keep a searchable run of letters, plus the exact position and kind of
/// every intervening hyphen. Removing one from the lookup index confers
/// no permission to omit it during comparison.
priv struct LineIndex {
  position : Array[Int32]
  gap : Array[Int32]
  required : Array[Int32]
  locations : Array[Int32]
}

///|
/// A positive gap is a compulsory sign. Negative denotes a verified
/// line-end opportunity. Spacing and all other characters remain literal.
fn line_index(s : String, cuts : FixedArray[Int32]) -> LineIndex? {
  let position = []
  let gap = []
  let required = []
  let locations = []
  let mut cursor = 0
  let mut fixed = 0
  let mut pending = 0
  for i in 0..<s.length() {
    let code = s[i].to_int()
    let optional = cursor < cuts.length() && cuts[cursor] == i
    if optional {
      if !(code is (45 | 0x2010)) ||
        !lowercase(s, i - 2) ||
        !lowercase(s, i - 1) ||
        !lowercase(s, i + 1) ||
        !lowercase(s, i + 2) {
        return None
      }
      cursor += 1
    }
    if code is (45 | 0x2010) && lowercase(s, i - 1) && lowercase(s, i + 1) {
      if optional {
        pending = -code
      } else {
        pending = code
        fixed += 1
      }
      locations.push(position.length())
    } else {
      gap.push(pending)
      required.push(fixed)
      position.push(i)
      pending = 0
    }
  }
  if cursor != cuts.length() {
    return None
  }
  Some({ position, gap, required, locations, })
}

///|
/// Every compulsory sign on either side needs a counterpart of the
/// same kind. Count those in the page interval in O(1). Check only
/// query gaps, never the power set of possible line breaks. This path
/// emits *additional* candidates requiring both retention and joining.
fn LineIndex::mixed_at(
  page : LineIndex,
  start : Int32,
  query : LineIndex,
) -> Bool {
  let width = query.position.length()
  let last = start + width - 1
  let need = page.required[last] - page.required[start]
  if need > query.locations.length() {
    return false
  }
  let mut together = 0
  let mut kept = false
  let mut seen = 0
  for j in query.locations {
    let a = query.gap[j]
    let b = page.gap[start + j]
    if b == 0 {
      if a > 0 {
        return false
      }
    } else if a.abs() == b.abs() {
      if b > 0 {
        seen += 1
      }
      if (a < 0) != (b < 0) {
        kept = true
      }
      together += 1
    } else if a > 0 || b > 0 {
      return false
    }
  }
  let extra = page.position[last] - page.position[start] + 1 - width
  seen == need &&
  kept &&
  (together < query.locations.length() || together < extra)
}

///|
/// A quote can contain a compound split at its own hyphen and a second
/// word split only by the typesetter. The literal and all-joined passes
/// both miss it. Search the letter sequence once, then verify each gap.
/// As with locate_printed the output contains groups of five. These
/// extra results carry flag 1. The caller still has to confirm the span.
pub fn locate_mixed(
  page : String,
  page_cuts : FixedArray[Int32],
  query : String,
  query_cuts : FixedArray[Int32],
  before : String,
  after : String,
) -> FixedArray[Int32] {
  if query.length() < 8 ||
    query.length() > 440 ||
    page.length() > 240000 ||
    page.length() < 8 ||
    page_cuts.length() > 8192 ||
    query_cuts.length() > 440 ||
    page_cuts.length() + query_cuts.length() < 2 ||
    before.length() > 96 ||
    after.length() > 96 ||
    query[0].to_int() is (0xdc00..<=0xdfff) ||
    query[query.length() - 1].to_int() is (0xd800..<=0xdbff) ||
    (query.find("-") is None && query.find("‐") is None) ||
    (page.find("-") is None && page.find("‐") is None) {
    return []
  }
  for c in query {
    let u = c.to_int()
    if broken_code(u) || u is (0x202a..<=0x202e | 0x2066..<=0x2069) {
      return []
    }
  }
  guard line_index(query, query_cuts) is Some(q) else { return [] }
  let m = q.position.length()
  if m < 7 || q.locations.is_empty() {
    return []
  }
  guard line_index(page, page_cuts) is Some(p) else { return [] }
  if p.position.length() < m || p.locations.is_empty() {
    return []
  }
  let links = FixedArray::make(m, 0)
  let mut run = 0
  for i in 1..<m {
    let c = query[q.position[i]]
    while run > 0 && query[q.position[run]] != c {
      run = links[run - 1]
    }
    if query[q.position[run]] == c {
      run += 1
    }
    links[i] = run
  }
  let out = []
  run = 0
  for i, unit in p.position {
    let c = page[unit]
    while run > 0 && query[q.position[run]] != c {
      run = links[run - 1]
    }
    if query[q.position[run]] == c {
      run += 1
    }
    if run < m {
      continue
    }
    run = links[run - 1]
    let first = i + 1 - m
    if !p.mixed_at(first, q) {
      continue
    }
    let start = p.position[first]
    let end = unit + 1
    let mut left = 0
    let mut right = 0
    while left < start &&
          left < before.length() &&
          page[start - 1 - left] == before[before.length() - 1 - left] {
      left += 1
    }
    while end + right < page.length() &&
          right < after.length() &&
          page[end + right] == after[right] {
      right += 1
    }
    out.push(start)
    out.push(end)
    out.push(left)
    out.push(right)
    out.push(1)
    if out.length() >= 5 * 81 {
      break
    }
  }
  FixedArray::makei(out.length(), i => out[i])
}

///|
/// Manual search including phrases with both an intact compound and a
/// discretionary line break. Preserve the earlier search and its error
/// semantics, merge by printed interval, prefer literal evidence at ties,
/// and disclose a truncated result even when all extra hits came earlier.
pub fn find_with_compounds(
  page : String,
  quote : String,
  limit~ : Int32 = 20,
) -> Result[PageHits, SearchError] {
  let base = match find_on_page(page, quote, limit~) {
    Err(reason) => return Err(reason)
    Ok(found) => found
  }
  if (quote.find("-") is None && quote.find("‐") is None) ||
    (page.find("-") is None && page.find("‐") is None) {
    return Ok(base)
  }
  let doc = project_lines(page)
  let q = project_lines(quote)
  let hits = base.hits
  if doc.dashes.length() + q.dashes.length() >= 2 {
    let more = locate_mixed(
      doc.text,
      FixedArray::makei(doc.dashes.length(), i => doc.dashes[i]),
      q.text,
      FixedArray::makei(q.dashes.length(), i => q.dashes[i]),
      "",
      "",
    )
    for i in 0..<(more.length() / 5) {
      let start = doc.origin[more[i * 5]]
      let end = doc.origin[more[i * 5 + 1] - 1] + 1
      if !hits.any(h => h.start == start && h.end == end) {
        hits.push({ start, end, joined: true, unknown_letter: false, })
      }
    }
  }
  hits.sort_by((a, b) => {
    if a.start == b.start {
      a.end.compare(b.end)
    } else {
      a.start.compare(b.start)
    }
  })
  let truncated = base.truncated || hits.length() > limit
  if hits.length() > limit {
    hits.truncate(limit)
  }
  Ok({ hits, truncated, })
}
