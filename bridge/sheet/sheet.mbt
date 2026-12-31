///|
#export_name("openSheet")
pub fn create(ids : FixedArray[Int32]) -> @manual.ProofSheet? {
  @manual.ProofSheet::new(ids)
}

///|
#export_name("current")
pub fn current(set : @manual.ProofSheet?) -> Int32 {
  guard set is Some(sheet) else { return -1 }
  sheet.current().unwrap_or(-1)
}

///|
#export_name("mark")
pub fn mark(set : @manual.ProofSheet?, id : Int32, take : Bool) -> Bool {
  guard set is Some(sheet) else { return false }
  sheet.choose(id, take)
}

///|
#export_name("back")
pub fn back(set : @manual.ProofSheet?) -> Bool {
  guard set is Some(sheet) else { return false }
  sheet.back()
}

///|
#export_name("count")
pub fn count(set : @manual.ProofSheet?) -> Int32 {
  guard set is Some(sheet) else { return 0 }
  sheet.count()
}

///|
#export_name("choice")
pub fn choice(set : @manual.ProofSheet?, slot : Int32) -> Int32 {
  guard set is Some(sheet) && sheet.choice(slot) is Some(mark) else {
    return -1
  }
  if mark {
    1
  } else {
    0
  }
}

///|
#export_name("finish")
pub fn finish(
  set : @manual.ProofSheet?,
  live : FixedArray[Int32],
) -> FixedArray[Int32] {
  guard set is Some(sheet) else { return [-1] }
  sheet.finish(live).unwrap_or([-1])
}
