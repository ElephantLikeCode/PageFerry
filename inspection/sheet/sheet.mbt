///|
/// A short, ordered pass over manually reviewed locations. Row identifiers
/// are zero-based. No PDF, note, filename or proposed location is stored.
/// The host must revalidate the actual locations and notes at commit time.
struct ProofSheet {
  rows : FixedArray[Int32]
  marked : FixedArray[Bool]
  mut cursor : Int32
  mut picks : Int32
  mut closed : Bool
}

///|
/// One sheet has at most eight rows, each of which must be presented once
/// in order. The caller can split a larger job into independent sheets.
pub fn ProofSheet::new(rows : FixedArray[Int32]) -> ProofSheet? {
  if rows.length() < 1 || rows.length() > 8 {
    return None
  }
  for i in 0..<rows.length() {
    if rows[i] < 0 || (i > 0 && rows[i - 1] >= rows[i]) {
      return None
    }
  }
  Some({
    rows: rows.copy(),
    marked: FixedArray::make(rows.length(), false),
    cursor: 0,
    picks: 0,
    closed: false,
  })
}

///|
/// The single row that can be marked now, if the sheet is still open.
pub fn ProofSheet::current(self : ProofSheet) -> Int32? {
  if self.closed || self.cursor >= self.rows.length() {
    None
  } else {
    Some(self.rows[self.cursor])
  }
}

///|
/// Tentatively mark or leave one row. Repeated events for the previous
/// row must never select a second row.
pub fn ProofSheet::choose(self : ProofSheet, row : Int32, keep : Bool) -> Bool {
  guard self.current() is Some(id) && id == row else { return false }
  self.marked[self.cursor] = keep
  if keep {
    self.picks += 1
  }
  self.cursor += 1
  true
}

///|
/// Cancel the latest choice. Its row must be reviewed again.
pub fn ProofSheet::back(self : ProofSheet) -> Bool {
  if self.closed || self.cursor == 0 {
    return false
  }
  self.cursor -= 1
  if self.marked[self.cursor] {
    self.marked[self.cursor] = false
    self.picks -= 1
  }
  true
}

///|
pub fn ProofSheet::count(self : ProofSheet) -> Int32 {
  self.picks
}

///|
/// Preview a choice in sheet order. Unseen or invalid positions are
/// distinct from rows that were deliberately left for later.
pub fn ProofSheet::choice(self : ProofSheet, slot : Int32) -> Bool? {
  if self.closed || slot < 0 || slot >= self.cursor {
    None
  } else {
    Some(self.marked[slot])
  }
}

///|
/// Finish exactly once after every choice. A changed roster invalidates
/// the sheet. Callers must supply only the still-valid identifiers in the
/// original order. Even an omitted, unselected row invalidates the batch.
pub fn ProofSheet::finish(
  self : ProofSheet,
  live : FixedArray[Int32],
) -> FixedArray[Int32]? {
  if self.closed || self.cursor != self.rows.length() {
    return None
  }
  self.closed = true
  if live.length() != self.rows.length() {
    return None
  }
  let out = FixedArray::make(self.picks, 0)
  let mut n = 0
  for i, id in live {
    if self.rows[i] != id {
      return None
    }
    if self.marked[i] {
      out[n] = id
      n += 1
    }
  }
  Some(out)
}
