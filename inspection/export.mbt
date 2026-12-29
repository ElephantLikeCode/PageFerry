///|
/// A local receipt for an exported annotation. Only the reserved PDF
/// name, page and input index are stored. The caller keeps the note text,
/// geometry and the PDF itself. Page numbers are zero-based.
priv struct Ticket {
  page : Int32
  index : Int32
  mut seen : Bool
}

///|
priv struct Sheet {
  mut existing : Int32
  mut expected : Int32
  mut checked : Int32
}

///|
/// Once readback starts, names and counts are frozen. A failure is
/// sticky: callers cannot hide a duplicate by ignoring one observation.
struct ExportAudit {
  pages : Int32
  sheets : Map[Int32, Sheet]
  tickets : Map[String, Ticket]
  mut locked : Bool
  mut failed : Bool
  mut outstanding : Int32
  mut current : Int32
  mut left : Int32
  mut pending : Int32
}

///|
#derive(Eq, Debug)
pub(all) enum Lookup {
  Existing
  Verify(Int32)
  Rejected
}

///|
pub fn ExportAudit::new(pages : Int32) -> ExportAudit {
  {
    pages,
    sheets: Map([]),
    tickets: Map([]),
    locked: false,
    failed: pages < 1,
    outstanding: 0,
    current: -1,
    left: 0,
    pending: -1,
  }
}

///|
fn ExportAudit::reject(self : ExportAudit) -> Bool {
  self.failed = true
  false
}

///|
fn ExportAudit::sheet(self : ExportAudit, page : Int32) -> Sheet {
  if self.sheets.get(page) is Some(found) {
    return found
  }
  let item = { existing: 0, expected: 0, checked: 0, }
  self.sheets[page] = item
  item
}

///|
/// Record one annotation already present in the target. It need not
/// have a unique name. Its presence contributes to a lower bound only.
pub fn ExportAudit::retain(self : ExportAudit, page : Int32) -> Bool {
  if self.failed || self.locked || page < 0 || page >= self.pages {
    return self.reject()
  }
  let item = self.sheet(page)
  if item.existing == 2147483647 {
    return self.reject()
  }
  item.existing += 1
  true
}

///|
/// Registration order gives the index returned by lookup. Names are
/// unique across all pages, even for replies and cross-page fragments.
pub fn ExportAudit::expect(
  self : ExportAudit,
  page : Int32,
  name : String,
) -> Bool {
  if self.failed ||
    self.locked ||
    page < 0 ||
    page >= self.pages ||
    name == "" ||
    self.tickets.contains(name) ||
    self.outstanding == 2147483647 {
    return self.reject()
  }
  let sheet = self.sheet(page)
  sheet.expected += 1
  self.tickets[name] = { page, index: self.outstanding, seen: false, }
  self.outstanding += 1
  true
}

///|
pub fn ExportAudit::seal(self : ExportAudit) -> Bool {
  if self.failed || self.locked {
    return self.reject()
  }
  self.locked = true
  true
}

///|
/// Start a page containing new marks and declare the number of actual
/// annotations read from it, after applying the reader's type filter.
pub fn ExportAudit::open_sheet(
  self : ExportAudit,
  page : Int32,
  observed : Int32,
) -> Bool {
  guard self.sheets.get(page) is Some(sheet) else { return self.reject() }
  if !self.locked ||
    self.failed ||
    self.current >= 0 ||
    sheet.expected < 1 ||
    sheet.checked != 0 ||
    observed < sheet.expected ||
    observed - sheet.expected < sheet.existing {
    return self.reject()
  }
  self.left = observed
  self.current = page
  true
}

///|
/// Every observed annotation, including those with no name, must pass
/// through lookup once. A reserved name on another touched page is an
/// error. Existing unregistered names need not be unique in a PDF.
pub fn ExportAudit::lookup(self : ExportAudit, name : String) -> Lookup {
  if self.failed || self.current < 0 || self.left <= 0 || self.pending >= 0 {
    self.failed = true
    return Rejected
  }
  self.left -= 1
  guard self.tickets.get(name) is Some(ticket) else { return Existing }
  if ticket.seen || ticket.page != self.current {
    self.failed = true
    return Rejected
  }
  ticket.seen = true
  self.pending = ticket.index
  Verify(ticket.index)
}

///|
/// A name match alone cannot make a file pass. Each promised annotation
/// requires a successful, explicit content and geometry check.
pub fn ExportAudit::record(
  self : ExportAudit,
  index : Int32,
  correct : Bool,
) -> Bool {
  if self.failed || !correct || index < 0 || index != self.pending {
    return self.reject()
  }
  let sheet = self.sheets[self.current]
  sheet.checked += 1
  self.pending = -1
  self.outstanding -= 1
  true
}

///|
pub fn ExportAudit::close_sheet(self : ExportAudit) -> Bool {
  if self.failed || self.current < 0 || self.pending >= 0 || self.left != 0 {
    return self.reject()
  }
  let sheet = self.sheets[self.current]
  if sheet.checked != sheet.expected {
    return self.reject()
  }
  self.current = -1
  true
}

///|
/// This checks persistence in the output. It is not proof that the
/// application or the user picked the right passage in the first place.
pub fn ExportAudit::complete(self : ExportAudit) -> Bool {
  self.locked && !self.failed && self.current < 0 && self.outstanding == 0
}

///|
fn line_endings(s : String) -> String {
  if s.contains("\r") {
    s.replace_all(old="\r\n", new="\n").replace_all(old="\r", new="\n")
  } else {
    s
  }
}

///|
/// PDF strings may use CR, LF or CRLF. Preserve all other differences,
/// including whitespace, letter case and the sign of a quantity.
pub fn note_matches(
  kind : String,
  seen : String,
  author : String,
  by : String,
  body : String,
  text : String,
  appearance : Bool,
) -> Bool {
  kind == seen &&
  kind != "" &&
  (kind != "FreeText" || appearance) &&
  author == by &&
  line_endings(body) == line_endings(text)
}

///|
/// PDF.js returns single-precision coordinates for InkList, while
/// QuadPoints and the reader's shape geometry have double precision.
/// Reject NaN, infinity, missing points and a changed point order.
pub fn same_trace(
  left : FixedArray[Double],
  right : FixedArray[Double],
  ink : Bool,
) -> Bool {
  if left.length() == 0 ||
    left.length() != right.length() ||
    left.length() % 2 != 0 {
    return false
  }
  let limit = if ink { 0.0002 } else { 0.0001 }
  for i in 0..<left.length() {
    let x = if ink { Float::from_double(left[i]).to_double() } else { left[i] }
    if !((x - right[i]).abs() < limit) {
      return false
    }
  }
  true
}
