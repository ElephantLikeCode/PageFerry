///|
#export_name("quoteEnclosure")
pub fn certificate(
  before : String,
  selected : String,
  after : String,
  new_before : String,
  proposed : String,
  new_after : String,
) -> Int32 {
  match
    @proof.enclosure(before, selected, after, new_before, proposed, new_after) {
    Review => 0
    Unchanged => 1
    PunctuationSpacing => 2
    CheckContext => 3
  }
}
