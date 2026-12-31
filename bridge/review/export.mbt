///|
#export_name("selectionDelta")
pub fn delta(old : String, next : String) -> Int32 {
  match @manual.selection_delta(old, next) {
    SamePrint => 0
    BreakSpelling => 1
    InspectText => 2
  }
}
