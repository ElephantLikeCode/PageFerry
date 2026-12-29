///|
/// Uniform inspection of a frozen list of *eligible text annotations*.
/// Only population indices and decisions enter the sampler. It does not
/// know a filename, a PDF page number, a quote or the author's identity.
#derive(Eq, Debug)
pub(all) enum Finding {
  Unseen
  Confirmed
  Returned
}

///|
struct Inspection {
  deck : FixedArray[Int32]
  findings : FixedArray[Finding]
  width : Int32
  mut start : Int32
  mut count : Int32
  mut current : Int32
  mut confirmed : Int32
  mut returned : Int32
}

///|
/// The caller keeps the original snapshot in order. Deleting an item
/// from the live document never renumbers this snapshot.
pub fn Inspection::new(size : Int32, width~ : Int32 = 12) -> Inspection? {
  if size < 1 || size > 200000 || width < 1 || width > 128 {
    return None
  }
  Some({
    deck: FixedArray::makei(size, i => i),
    findings: FixedArray::make(size, Unseen),
    width,
    start: 0,
    count: 0,
    current: 0,
    confirmed: 0,
    returned: 0,
  })
}

///|
/// Each supplied value should be uniform in [0,2^30). Reject the
/// uneven tail instead of giving the first few entries an extra vote.
/// The source of randomness belongs to the host, independent of the
/// order of a PDF, its pages and the decisions seen so far.
fn offset(word : Int32, remaining : Int32) -> Int32? {
  let limit = 1073741824
  if word < 0 ||
    word >= limit ||
    remaining <= 0 ||
    word >= limit - limit % remaining {
    return None
  }
  Some(word % remaining)
}

///|
/// A partial Fisher-Yates shuffle without replacement. Either the entire
/// new batch is ready, or nothing is changed, including the previous
/// summary and the unseen suffix. Do not skip a partially reviewed batch.
pub fn Inspection::draw(self : Inspection, entropy : FixedArray[Int32]) -> Bool {
  let begin = self.start + self.count
  if begin >= self.deck.length() || self.current != begin {
    return false
  }
  let available = self.deck.length() - begin
  let n = if available < self.width { available } else { self.width }
  let selected = []
  for word in entropy {
    let remaining = available - selected.length()
    if offset(word, remaining) is Some(i) {
      selected.push(i)
      if selected.length() == n {
        break
      }
    }
  }
  if selected.length() != n {
    return false
  }
  for i in 0..<n {
    let a = begin + i
    let b = a + selected[i]
    let prior = self.deck[a]
    self.deck[a] = self.deck[b]
    self.deck[b] = prior
  }
  self.start = begin
  self.count = n
  true
}

///|
/// Original row index of the next unreviewed item in the current batch.
pub fn Inspection::next(self : Inspection) -> Int32? {
  if self.current < self.start + self.count {
    Some(self.deck[self.current])
  } else {
    None
  }
}

///|
/// Refuse a stale button click after a navigation or a second click on
/// the same item. A return is counted only after the host has withdrawn
/// the automatic decision. Recording a confirmation never writes a PDF.
pub fn Inspection::record(
  self : Inspection,
  index : Int32,
  result : Finding,
) -> Bool {
  if self.next() != Some(index) ||
    result == Unseen ||
    self.findings[index] != Unseen {
    return false
  }
  self.findings[index] = result
  if result == Confirmed {
    self.confirmed += 1
  } else {
    self.returned += 1
  }
  self.current += 1
  true
}

///|
/// Check a row of the original snapshot when the reader is reopened.
/// Editing the inspected population invalidates the inspection. An
/// explicit return changes the expected automatic status of just one row.
pub fn Inspection::expects(
  self : Inspection,
  index : Int32,
  automatic : Bool,
) -> Bool {
  index >= 0 &&
  index < self.findings.length() &&
  (self.findings[index] != Returned) == automatic
}

///|
#derive(Eq, Debug, ToJson)
pub(all) struct Progress {
  population : Int32
  drawn : Int32
  reviewed : Int32
  confirmed : Int32
  returned : Int32
  batch_size : Int32
  batch_done : Int32
  batch_returned : Int32
}

///|
/// Counts concern the inspected sample only. No identity, row order,
/// note, label or page location appears in Progress.
pub fn Inspection::progress(self : Inspection) -> Progress {
  let mut group_returned = 0
  for i in self.start..<self.current {
    if self.findings[self.deck[i]] == Returned {
      group_returned += 1
    }
  }
  {
    population: self.deck.length(),
    drawn: self.start + self.count,
    reviewed: self.current,
    confirmed: self.confirmed,
    returned: self.returned,
    batch_size: self.count,
    batch_done: self.current - self.start,
    batch_returned: group_returned,
  }
}

///|
/// Standalone shareable counts. Intentionally a closed schema, not a
/// serialized project, sample key or list of sampled indices.
pub fn Inspection::report(self : Inspection) -> Json {
  let state = self.progress()
  {
    "format": "pageferry.text-inspection.1",
    "population": state.population,
    "drawn": state.drawn,
    "reviewed": state.reviewed,
    "confirmed": state.confirmed,
    "returned": state.returned,
  }
}

///|
/// Illustrative probability, conditional on a known hypothetical number
/// of affected rows, not a claim about this document's accuracy.
/// A sample that did not flag a problem is consistent with missed errors.
pub fn detection_probability(
  population : Int32,
  affected : Int32,
  drawn : Int32,
) -> Double? {
  if population < 1 ||
    population > 200000 ||
    drawn < 0 ||
    drawn > population ||
    affected < 0 ||
    affected > population {
    return None
  }
  if drawn == 0 || affected == 0 {
    return Some(0.0)
  }
  if drawn > population - affected {
    return Some(1.0)
  }
  let mut missed = 1.0
  // Use the shorter of the symmetric hypergeometric products.
  let steps = if affected < drawn { affected } else { drawn }
  let withheld = if affected < drawn { drawn } else { affected }
  for i in 0..<steps {
    missed *= (population - withheld - i).to_double() /
      (population - i).to_double()
  }
  Some(1.0 - missed)
}
