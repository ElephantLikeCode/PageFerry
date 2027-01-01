///|
#export_name("reviewSpacing")
pub fn spacing(old : String, target : String) -> Bool {
  @scope.same_gap(old, target)
}

///|
#export_name("sectionOwner")
pub fn head(response : Bool, reviewer : Int32, prior : Int32) -> Int32 {
  @scope.section_owner(response, reviewer, prior)
}

///|
#export_name("localOwner")
pub fn within_block(
  numbers : FixedArray[Int32],
  positions : FixedArray[Int32],
  start : Int32,
  end : Int32,
) -> Int32 {
  @scope.local_owner(numbers, positions, start, end)
}
