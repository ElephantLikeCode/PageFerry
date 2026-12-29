///|
#export_name("exportAudit")
pub fn create_audit(pages : Int32) -> @inspection.ExportAudit {
  @inspection.ExportAudit::new(pages)
}

///|
#export_name("auditRetain")
pub fn retain(audit : @inspection.ExportAudit, page : Int32) -> Bool {
  audit.retain(page)
}

///|
#export_name("auditExpect")
pub fn expect_item(
  audit : @inspection.ExportAudit,
  page : Int32,
  name : String,
) -> Bool {
  audit.expect(page, name)
}

///|
#export_name("auditSeal")
pub fn seal(audit : @inspection.ExportAudit) -> Bool {
  audit.seal()
}

///|
#export_name("auditOpen")
pub fn open_sheet(
  audit : @inspection.ExportAudit,
  page : Int32,
  count : Int32,
) -> Bool {
  audit.open_sheet(page, count)
}

///|
#export_name("auditLookup")
pub fn lookup_item(audit : @inspection.ExportAudit, name : String) -> Int32 {
  match audit.lookup(name) {
    Existing => -1
    Verify(index) => index
    Rejected => -2
  }
}

///|
#export_name("auditRecord")
pub fn record_item(
  audit : @inspection.ExportAudit,
  index : Int32,
  ok : Bool,
) -> Bool {
  audit.record(index, ok)
}

///|
#export_name("auditClose")
pub fn close_sheet(audit : @inspection.ExportAudit) -> Bool {
  audit.close_sheet()
}

///|
#export_name("auditComplete")
pub fn audit_complete(audit : @inspection.ExportAudit) -> Bool {
  audit.complete()
}

///|
#export_name("noteMatches")
pub fn note_matches(
  kind : String,
  seen : String,
  author : String,
  by : String,
  body : String,
  text : String,
  appearance : Bool,
) -> Bool {
  @inspection.note_matches(kind, seen, author, by, body, text, appearance)
}

///|
#export_name("sameTrace")
pub fn same_trace(
  left : FixedArray[Double],
  right : FixedArray[Double],
  ink : Bool,
) -> Bool {
  @inspection.same_trace(left, right, ink)
}
