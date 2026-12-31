///|
#export_name("readEdits")
pub fn read_edits(left : String, right : String) -> String {
  if left.length() > 120000 || right.length() > 120000 {
    return ""
  }
  let a : @sheet.Cover = @json.from_json(@json.parse(left)) catch {
    _ => return ""
  }
  let b : @sheet.Cover = @json.from_json(@json.parse(right)) catch {
    _ => return ""
  }
  guard @sheet.review_edits(a, b, unique=true) is Some(facts) else { return "" }
  @json.ToJson::to_json(facts).stringify()
}

///|
#export_name("readDiff")
pub fn read_diff(left : String, right : String) -> String {
  guard @sheet.excerpt_change(left, right, false) is Some(facts) else {
    return ""
  }
  @json.ToJson::to_json(facts).stringify()
}
