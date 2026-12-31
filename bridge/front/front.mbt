///|
#export_name("compareCovers")
pub fn compare_covers(
  left : String,
  right : String,
  repeat : Int32,
) -> FixedArray[Int32] {
  if left.length() > 120000 || right.length() > 120000 {
    return []
  }
  let a : @sheet.Cover = @json.from_json(@json.parse(left)) catch {
    _ => return []
  }
  let b : @sheet.Cover = @json.from_json(@json.parse(right)) catch {
    _ => return []
  }
  // A single negative entry is a warning, never a context length.
  match @sheet.caution(a, b, new_copy=repeat == 1) {
    Some(Record) => return [-1]
    Some(Title) => return [-2]
    Some(Nearby) => return [-3]
    Some(Repeated) => return [-4]
    None => ()
  }
  guard @sheet.check(a, b) is Some(v) else { return [] }
  [v.before, v.after]
}
