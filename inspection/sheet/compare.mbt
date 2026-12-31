///|
/// The part of a printed excerpt being compared. Compare the three
/// parts independently so a matching word cannot cross the selection.
pub(all) enum Region {
  Before
  Selected
  After
}

///|
/// UTF-16 offsets into the original, unmodified string. Changes are
/// half-open intervals. A detached outer edge is deliberately unmarked.
pub struct Passage {
  start : Int32
  end : Int32
  changes : Array[(Int32, Int32)]
  anchored : Bool
}

///|
priv struct Token {
  lo : Int32
  hi : Int32
  key : String
}

///|
fn letter(n : Int32) -> Bool {
  n is (65..<=90 | 97..<=122)
}

///|
fn spaces(n : Int32) -> Bool {
  n is (9..<=13 | 32 | 160 | 0x2000..<=0x200a | 0x2028 | 0x2029 | 0x3000)
}

///|
/// The key is for aligning the display only. Even an unambiguous wrap
/// keeps its original hyphen and break in the returned interval. Reject
/// malformed surrogates rather than exposing offsets in a broken pair.
fn tokens(text : String) -> Array[Token]? {
  let out = []
  let mut i = 0
  while i < text.length() {
    let start = i
    let n = text[i].to_int()
    i += 1
    if spaces(n) {
      continue
    }
    if letter(n) {
      while i < text.length() {
        let code = text[i].to_int()
        if letter(code) {
          i += 1
        } else if code is (45 | 0x2010) &&
          i + 2 < text.length() &&
          text[i + 1] == '\n' &&
          letter(text[i + 2].to_int()) {
          i += 3
        } else if code is (45 | 0x2010) &&
          i + 2 == text.length() &&
          text[i + 1] == '\n' {
          // The selection starts on the second half of this word.
          // Keep the wrap in the display, never as a stand-alone edit.
          i += 2
        } else {
          break
        }
      }
    } else if n is (48..<=57) {
      while i < text.length() && text[i].to_int() is (48..<=57) {
        i += 1
      }
    } else if n is (0xd800..<=0xdbff) {
      if i == text.length() || !(text[i].to_int() is (0xdc00..<=0xdfff)) {
        return None
      }
      i += 1
    } else if n is (0xdc00..<=0xdfff) {
      return None
    }
    let ink = text[start:i].to_owned()
    let key = ink
      .replace_all(old="-\n", new="")
      .replace_all(old="‐\n", new="")
    out.push({ lo: start, hi: i, key, })
  }
  Some(out)
}

///|
/// Match whole words from the marked end outwards. A long name or
/// number should carry more weight than a comma or common one-letter
/// article. Cap each weight to avoid a single long identifier dominating.
fn pairs(a : Array[Token], b : Array[Token]) -> Array[(Int32, Int32)] {
  let m = b.length() + 1
  let grid = FixedArray::make((a.length() + 1) * m, 0)
  let mut i = a.length()
  while i > 0 {
    i -= 1
    let mut j = b.length()
    while j > 0 {
      j -= 1
      let k = m * i + j
      grid[k] = if a[i].key == b[j].key {
        grid[k + m + 1] + a[i].key.length().min(10)
      } else {
        grid[k + 1].max(grid[k + m])
      }
    }
  }
  let mut j = 0
  let out = []
  while i < a.length() && j < b.length() {
    let k = i * m + j
    if a[i].key == b[j].key {
      out.push((i, j))
      i += 1
      j += 1
    } else if grid[k + 1] > grid[k + m] {
      j += 1
    } else {
      i += 1
    }
  }
  out
}

///|
fn distance(word : Token, size : Int32, leading : Bool) -> Int32 {
  if leading {
    size - word.lo
  } else {
    word.hi
  }
}

///|
/// A common outer boundary avoids showing text introduced by clipping as
/// an editorial addition. Prefer the end of an aligned sentence. If no
/// shared run is long enough, return a plain excerpt with no edit marks.
fn fence(
  a : Array[Token],
  b : Array[Token],
  hits : Array[(Int32, Int32)],
  l : Int32,
  r : Int32,
  leading : Bool,
) -> (Int32, Int32)? {
  let mut best = None
  let mut penalty = 1000
  let mut weight = 0
  let mut p = -2
  let mut q = -2
  for hit in hits {
    let (i, j) = hit
    if i != p + 1 || j != q + 1 {
      weight = 0
    }
    p = i
    q = j
    weight += a[i].key.length().min(10)
    let u = distance(a[i], l, leading)
    let v = distance(b[j], r, leading)
    if u.max(v) > 124 {
      break
    }
    if weight < 10 || u.min(v) < 40 {
      continue
    }
    if leading &&
      a[i].key
      is ("." | "!" | "?" | "。" | "！" | "？" | "," | "，" | ":" | "：") {
      continue
    }
    let stop = !leading && a[i].key is ("." | "!" | "?" | "。" | "！" | "？")
    let score = (u - 79).abs() + (v - 79).abs() - (if stop { 78 } else { 0 })
    if score < penalty {
      penalty = score
      best = Some((i, j))
    }
  }
  best
}

///|
fn frame(
  tokens : Array[Token],
  length : Int32,
  matched : FixedArray[Bool],
  last : Int32?,
  region : Region,
) -> Passage {
  let full = region is Selected
  let leading = region is Before
  let anchored = full || last is Some(_)
  let changes = []
  let mut start = 0
  let mut end = length
  let mut count = 0
  for i, token in tokens {
    if last is Some(limit) && i > limit {
      break
    }
    if !anchored && distance(token, length, leading) > 92 && i > 0 {
      break
    }
    if !full {
      if leading {
        start = token.lo
      } else {
        end = token.hi
      }
    }
    if anchored && !matched[i] {
      changes.push((token.lo, token.hi))
    }
    count += 1
  }
  if count == tokens.length() {
    start = 0
    end = length
  }
  if leading {
    changes.rev_in_place()
  }
  { start, end, changes, anchored, }
}

///|
/// Align two short excerpts for display, retaining both original spellings.
/// This comparison never certifies a reading, position or transfer. A
/// client should show the original line endings, including discretionary
/// hyphens, and the unchanged marked text. Maximum 384 UTF-16 units per
/// input. Whitespace-only differences do not count as word edits.
pub fn compare(
  old : String,
  fresh : String,
  region : Region,
) -> (Passage, Passage)? {
  if old.length() > 384 || fresh.length() > 384 {
    return None
  }
  guard tokens(old) is Some(a) && tokens(fresh) is Some(b) else { return None }
  if region is Before {
    a.rev_in_place()
    b.rev_in_place()
  }
  let hits = pairs(a, b)
  let ma = FixedArray::make(a.length(), false)
  let mb = FixedArray::make(b.length(), false)
  for pair in hits {
    let (i, j) = pair
    ma[i] = true
    mb[j] = true
  }
  let (l, r) = (old.length(), fresh.length())
  let edge = if region is Selected {
    None
  } else {
    fence(a, b, hits, l, r, region is Before)
  }
  Some(
    (
      frame(a, l, ma, edge.map(t => t.0), region),
      frame(b, r, mb, edge.map(t => t.1), region),
    ),
  )
}
