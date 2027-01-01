///|
#export_name("citationEdge")
pub fn edge(
  note : String,
  old : String,
  fresh : String,
  sides : String,
  new_sides : String,
  rightward : Bool,
) -> Int32 {
  match @proof.edge_citation(note, old, fresh, sides, new_sides, rightward) {
    Some((i, j)) => 1 + 16 * i + j
    None => 0
  }
}
