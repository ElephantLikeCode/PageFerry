///|
fn pair_audit() -> @inspection.ExportAudit {
  let a = @inspection.ExportAudit::new(3)
  ignore(a.expect(0, "new-A"))
  ignore(a.retain(0))
  ignore(a.expect(2, "new-B"))
  ignore(a.seal())
  a
}

///|
test "the output reader can enumerate pages and marks in either order" {
  let a = pair_audit()
  assert_false(a.complete())
  assert_true(a.open_sheet(2, 1))
  assert_eq(a.lookup("new-B"), Verify(1))
  assert_true(a.record(1, true))
  assert_true(a.close_sheet())
  assert_false(a.complete())
  assert_true(a.open_sheet(0, 3))
  assert_eq(a.lookup(""), Existing)
  assert_eq(a.lookup("new-A"), Verify(0))
  assert_true(a.record(0, true))
  assert_eq(a.lookup("other"), Existing)
  assert_false(a.complete())
  assert_true(a.close_sheet())
  assert_true(a.complete())
}

///|
test "old annotations cannot disappear from the page count" {
  let a = pair_audit()
  assert_false(a.open_sheet(0, 1))
  assert_false(a.open_sheet(0, 2))
  assert_false(a.complete())
  let b = pair_audit()
  assert_true(b.open_sheet(0, 2))
  assert_eq(b.lookup(""), Existing)
  assert_eq(b.lookup("unrelated"), Existing)
  assert_false(b.close_sheet())
  assert_false(b.complete())
}

///|
test "duplicate, wrong-page and late registrations fail closed" {
  let a = pair_audit()
  assert_true(a.open_sheet(0, 2))
  assert_eq(a.lookup("new-A"), Verify(0))
  assert_true(a.record(0, true))
  assert_eq(a.lookup("new-A"), Rejected)
  assert_false(a.close_sheet())
  let b = pair_audit()
  assert_true(b.open_sheet(2, 1))
  assert_eq(b.lookup("new-A"), Rejected)
  assert_false(b.complete())
  let c = @inspection.ExportAudit::new(3)
  assert_true(c.expect(1, "t"))
  assert_false(c.expect(2, "t"))
  assert_false(c.seal())
  assert_false(pair_audit().retain(1))
  assert_false(pair_audit().expect(1, "late"))
  assert_false(pair_audit().seal())
}

///|
test "matching a name does not acknowledge the contents" {
  for index in [-1, 0, 1] {
    let a = pair_audit()
    assert_true(a.open_sheet(2, 1))
    assert_eq(a.lookup("new-B"), Verify(1))
    assert_false(a.record(index, index != 1))
    assert_false(a.record(1, true))
    assert_false(a.complete())
  }
  let b = pair_audit()
  assert_true(b.open_sheet(0, 2))
  assert_eq(b.lookup("new-A"), Verify(0))
  assert_eq(b.lookup("other"), Rejected)
  assert_false(b.close_sheet())
  let c = pair_audit()
  assert_true(c.open_sheet(0, 2))
  assert_eq(c.lookup("new-A"), Verify(0))
  assert_true(c.record(0, true))
  assert_false(c.close_sheet())
}

///|
test "no silent skips on empty documents or bad page indices" {
  let empty = @inspection.ExportAudit::new(2)
  assert_true(empty.seal())
  assert_true(empty.complete())
  assert_false(@inspection.ExportAudit::new(0).seal())
  assert_false(@inspection.ExportAudit::new(1).expect(1, "outside"))
  assert_false(@inspection.ExportAudit::new(1).retain(-1))
  assert_false(@inspection.ExportAudit::new(1).expect(0, ""))
  assert_false(pair_audit().open_sheet(1, 0))
  assert_false(pair_audit().open_sheet(2, -1))
  assert_eq(pair_audit().lookup("new-B"), Rejected)
}

///|
test "recognize line ending changes without discarding substantive edits" {
  assert_true(
    @inspection.note_matches(
      "Text", "Text", "甲", "甲", "a\r\nb\rc", "a\nb\nc", false,
    ),
  )
  assert_true(
    @inspection.note_matches("FreeText", "FreeText", "", "", "量", "量", true),
  )
  assert_false(
    @inspection.note_matches(
      "FreeText", "FreeText", "", "", "量", "量", false,
    ),
  )
  assert_false(
    @inspection.note_matches("Text", "Text", "李", "王", "A", "A", true),
  )
  assert_false(
    @inspection.note_matches("Text", "Text", "", "", "−5", "5", true),
  )
  assert_false(
    @inspection.note_matches("Highlight", "Text", "", "", "a", "a", true),
  )
  assert_false(
    @inspection.note_matches("Text", "Text", "", "", "a b", "ab", true),
  )
}

///|
test "stroke and markup readbacks use their respective precisions" {
  assert_true(@inspection.same_trace([10.0, 20.0], [10.0, 20.00009], false))
  assert_false(@inspection.same_trace([10.0, 20.0], [10.0, 20.00011], false))
  assert_true(@inspection.same_trace([10.0, 20.0], [10.0, 20.00011], true))
  assert_true(@inspection.same_trace([12000.0004, 20.0], [12000.0, 20.0], true))
  assert_false(@inspection.same_trace([2.0, 3.0], [3.0, 2.0], false))
  assert_false(@inspection.same_trace([2.0], [2.0], true))
  assert_false(@inspection.same_trace([], [], true))
  assert_false(@inspection.same_trace([2.0, 3.0], [2.0, 3.0, 4.0, 5.0], false))
}
