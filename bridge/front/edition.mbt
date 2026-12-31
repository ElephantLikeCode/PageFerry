///|
#export_name("reviewTitle")
pub fn review_title(left : String, right : String) -> String {
  if left.length() > 120000 || right.length() > 120000 {
    return ""
  }
  let a : @sheet.Cover = @json.from_json(@json.parse(left)) catch {
    _ => return ""
  }
  let b : @sheet.Cover = @json.from_json(@json.parse(right)) catch {
    _ => return ""
  }
  guard @sheet.review_title(a, b, unique=true) is Some(ticket) else {
    return ""
  }
  @json.ToJson::to_json(ticket).stringify()
}
