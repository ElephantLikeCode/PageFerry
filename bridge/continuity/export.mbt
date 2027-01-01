///|
#export_name("checkContinuity")
pub fn check(
  before : String,
  selected : String,
  after : String,
  new_before : String,
  proposed : String,
  new_after : String,
) -> Int32 {
  match
    @proof.continuity(before, selected, after, new_before, proposed, new_after) {
    Inspect => 0
    Retained => 1
    SameLayoutText => 2
    NeedsDistinctAnchors => 3
  }
}

///|
#export_name("contestedLocation")
pub fn contested(
  a : String,
  b : String,
  c : String,
  d : String,
  e : String,
  f : String,
) -> Bool {
  @proof.contested(a, b, c, d, e, f)
}
