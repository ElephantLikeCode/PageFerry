///|
/// A written note may be the user's revision under somebody else's
/// byline. The byline is a literal PDF field, never a trusted identity.
#derive(Eq, Debug)
pub(all) enum Outcome {
  Unresolved
  LeftInSource
  Verbatim
  Amended
  Inconsistent
}

///|
/// Classify a single logical annotation, including a reply. Submitted
/// pages are 0-based. A handwritten group should be enumerated first.
pub fn classify(
  action : Int32,
  old_by : String,
  old_note : String,
  pending_note : String,
  target : Int32,
  saved_by : String,
  saved_note : String,
  page : Int32,
) -> Outcome {
  if action == 0 || action == 1 {
    if target != -1 || page != -1 || saved_by != "" || saved_note != "" {
      return Inconsistent
    }
    return if action == 0 { Unresolved } else { LeftInSource }
  }
  if action != 2 ||
    target < 0 ||
    target != page ||
    old_by != saved_by ||
    pending_note != saved_note {
    return Inconsistent
  }
  if saved_note == old_note {
    Verbatim
  } else {
    Amended
  }
}

///|
/// Groups are numbered by first occurrence. No trimmed or case-insensitive
/// matching: two labels that look similar need not be the same person.
priv struct Totals {
  unresolved : Int32
  left : Int32
  same : Int32
  amended : Int32
}

///|
/// One row per logical annotation. A page continuation contributes to
/// the count of PDF objects, never a second note.
struct Ledger {
  objects : Int32
  sources : Map[String, Int32]
  counts : Array[Totals]
  mut observed : Int32
  mut rows : Int32
  mut complete : Bool
  mut failed : Bool
}

///|
pub fn Ledger::new(objects : Int32) -> Ledger {
  {
    objects,
    sources: Map([]),
    counts: [],
    observed: 0,
    rows: 0,
    complete: false,
    failed: objects <= 0 || objects > 200000,
  }
}

///|
fn Ledger::reject(self : Ledger) -> Int32 {
  self.failed = true
  -1
}

///|
/// The caller walks logical annotations in source order. Do not expose
/// a partially read receipt, including after a rejected add.
pub fn Ledger::append(
  self : Ledger,
  ordinal : Int32,
  author : String,
  status : Outcome,
  objects : Int32,
) -> Int32 {
  if self.failed ||
    self.complete ||
    ordinal != self.rows ||
    self.rows >= 200000 ||
    author.length() > 4096 ||
    objects < 0 ||
    objects > 2 ||
    self.observed + objects > self.objects {
    return self.reject()
  }
  match status {
    Inconsistent => return self.reject()
    Verbatim | Amended => if objects == 0 { return self.reject() }
    Unresolved | LeftInSource => if objects != 0 { return self.reject() }
  }
  let index = match self.sources.get(author) {
    Some(i) => i
    None => {
      let i = self.counts.length()
      self.sources[author] = i
      self.counts.push({ unresolved: 0, left: 0, same: 0, amended: 0, })
      i
    }
  }
  let c = self.counts[index]
  self.counts[index] = match status {
    Verbatim => { ..c, same: c.same + 1, }
    Amended => { ..c, amended: c.amended + 1, }
    Unresolved => { ..c, unresolved: c.unresolved + 1, }
    LeftInSource => { ..c, left: c.left + 1, }
    Inconsistent => return self.reject()
  }
  self.rows += 1
  self.observed += objects
  index
}

///|
pub fn Ledger::seal(self : Ledger, rows : Int32) -> Bool {
  if self.failed ||
    self.complete ||
    self.observed != self.objects ||
    rows != self.rows {
    self.failed = true
    return false
  }
  self.complete = true
  true
}

///|
pub fn Ledger::count(self : Ledger, index : Int32, kind : Outcome) -> Int32 {
  if self.failed || !self.complete || index < 0 || index >= self.counts.length() {
    return -1
  }
  let value = self.counts[index]
  match kind {
    Unresolved => value.unresolved
    LeftInSource => value.left
    Verbatim => value.same
    Amended => value.amended
    Inconsistent => -1
  }
}
