///|
/// Nine separate strings keep the three highlighted intervals unambiguous.
/// Only lengths are returned, never DOM or PDF data.
#export_name("quotedContext")
pub fn quoted_context(fields : FixedArray[String]) -> FixedArray[Int32] {
  if fields.length() != 9 {
    return []
  }
  let cut = fn(i : Int32) -> @reading.Neighbourhood {
    { before: fields[i], selected: fields[i + 1], after: fields[i + 2], }
  }
  guard @quotation.quoted_context(cut(0), cut(3), cut(6)) is Some(s) else {
    return []
  }
  [s.first_before, s.first_after, s.second_before, s.second_after]
}
