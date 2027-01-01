///|
#export_name("parallelSlot")
pub fn advise(
  memo : String,
  old : String,
  revised : String,
  before : String,
  after : String,
  frame : String,
  new_frame : String,
) -> Int32 {
  match @pair.reference(memo, old, revised, before, after, frame, new_frame) {
    None => 0
    Some(k) => k + 1
  }
}
