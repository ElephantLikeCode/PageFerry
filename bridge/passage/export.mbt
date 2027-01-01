///|
#export_name("matchPassage")
pub fn match_block(
  before : String,
  selected : String,
  after : String,
  new_before : String,
  proposed : String,
  new_after : String,
) -> Int32 {
  match
    @proof.passage(before, selected, after, new_before, proposed, new_after) {
    Uncertain => 0
    Bounded => 1
    Extended => 2
  }
}
