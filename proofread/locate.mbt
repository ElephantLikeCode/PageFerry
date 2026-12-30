///|
/// True only of a suspected undecodable cell in the old text. A missing
/// character is never evidence of equivalence. Accept one such cell as a
/// manual search hint, surrounded by a long literal fragment on both sides.
fn broken_code(v : Int32) -> Bool {
  v < 32 || v == 0xfffd || v == 0x7f
}

///|
fn middle_letter(v : Int32) -> Bool {
  v is (0x61..<=0x7a | 0x41..<=0x5a | 0x391..<=0x3a9 | 0x3b1..<=0x3c9)
}

///|
/// Search one normalized page on request. Offsets are UTF-16 units.
/// The caller supplies sorted indices for dashes that physically end
/// printed lines. This routine never elides a mathematical minus, a
/// number separator, or an unmarked dash. Results are groups of five
/// integers: original start, exclusive end, matching left and right
/// context lengths, and an uncertainty flag (1 = joined, 2 = bad glyph).
/// No result from this search can authorize an automatic transfer.
pub fn locate_printed(
  page : String,
  cuts : FixedArray[Int32],
  query : String,
  before : String,
  after : String,
) -> FixedArray[Int32] {
  let m = query.length()
  let n = page.length()
  if m < 8 ||
    m > 440 ||
    n > 240000 ||
    m > n ||
    cuts.length() > 8192 ||
    before.length() > 96 ||
    after.length() > 96 {
    return []
  }
  if query[0].to_int() is (0xdc00..<=0xdfff) ||
    query[m - 1].to_int() is (0xd800..<=0xdbff) {
    return []
  }
  let mut hole = -1
  for j in 0..<m {
    let v = query[j].to_int()
    if v is (0x202a..<=0x202e | 0x2066..<=0x2069) {
      return []
    }
    if broken_code(v) {
      if hole >= 0 || j < 8 || m - j - 1 < 8 || m < 32 {
        return []
      }
      hole = j
    }
  }
  let mut prev = -1
  for index in 0..<cuts.length() {
    let i = cuts[index]
    if i < 2 || i >= n - 2 || i <= prev || !(page[i].to_int() is (45 | 0x2010)) {
      return []
    }
    for j in (i - 2)..<(i + 3) {
      if i != j && !(page[j].to_int() is (97..<=122)) {
        return []
      }
    }
    prev = i
  }
  let count = n - cuts.length()
  if count < m {
    return []
  }
  let map = FixedArray::make(count, 0)
  let mut skip = 0
  for i in 0..<n {
    if skip < cuts.length() && cuts[skip] == i {
      skip += 1
    } else {
      map[i - skip] = i
    }
  }
  // Use KMP on the longer exact anchor and verify the other side.
  // Overlapping copies are retained. This is a review list, not a vote.
  let offset = if hole >= 0 && hole < m - hole - 1 { hole + 1 } else { 0 }
  let width = if hole >= 0 && offset == 0 { hole } else { m - offset }
  let fail = FixedArray::make(width, 0)
  let mut run = 0
  for i in 1..<width {
    while run > 0 && query[offset + run] != query[offset + i] {
      run = fail[run - 1]
    }
    if query[offset + run] == query[offset + i] {
      run += 1
    }
    fail[i] = run
  }
  let out : Array[Int32] = []
  run = 0
  for i in 0..<count {
    let value = page[map[i]]
    while run > 0 && query[offset + run] != value {
      run = fail[run - 1]
    }
    if query[offset + run] == value {
      run += 1
    }
    if run < width {
      continue
    }
    run = fail[run - 1]
    let lo = i + 1 - width - offset
    let hi = lo + m
    if lo < 0 || hi > count {
      continue
    }
    if hole >= 0 {
      if !middle_letter(page[map[lo + hole]].to_int()) {
        continue
      }
      let mut good = true
      for j in 0..<m {
        if j != hole && page[map[lo + j]] != query[j] {
          good = false
          break
        }
      }
      if !good {
        continue
      }
    }
    let mut left = 0
    let mut right = 0
    while left < before.length() &&
          left < lo &&
          page[map[lo - left - 1]] == before[before.length() - left - 1] {
      left += 1
    }
    while right < after.length() &&
          hi + right < count &&
          page[map[hi + right]] == after[right] {
      right += 1
    }
    let a = map[lo]
    let b = map[hi - 1] + 1
    out.push(a)
    out.push(b)
    out.push(left)
    out.push(right)
    out.push((if b - a > m { 1 } else { 0 }) + (if hole >= 0 { 2 } else { 0 }))
    if out.length() >= 5 * 81 {
      break
    }
  }
  FixedArray::makei(out.length(), fn(i) { out[i] })
}
