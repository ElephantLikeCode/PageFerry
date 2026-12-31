///|
#export_name("draftFront")
pub fn draft_front(
  a : @citation.Passage?,
  b : @citation.Passage?,
  prior : String,
  revised : String,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  x.draft_front(y, prior, revised, old, next)
}

///|
#export_name("numberedBody")
pub fn numbered_body(
  a : @citation.Passage?,
  b : @citation.Passage?,
  from : Int32,
  to : Int32,
  prior : String,
  revised : String,
  left : @citation.RunningHeads,
  right : @citation.RunningHeads,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
) -> Bool {
  guard a is Some(x) else { return false }
  guard b is Some(y) else { return false }
  x.numbered_body(y, from, to, prior, revised, left, right, old, next)
}
