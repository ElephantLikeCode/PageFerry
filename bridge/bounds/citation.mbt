///|
/// At most 16 tokens in each list. Zero = no unique link. Otherwise
/// decode (value - 1) in radix 16 as sentence index and note index.
#export_name("citationSlot")
pub fn slot(
  note : String,
  old : String,
  fresh : String,
  sides : String,
  new_sides : String,
) -> Int32 {
  match @proof.citation(note, old, fresh, sides, new_sides) {
    Compare(a, b) => 1 + 16 * a + b
    NoLink | Ambiguous => 0
  }
}
