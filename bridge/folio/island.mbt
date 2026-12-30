///|
#export_name("islandPage")
pub fn island_page(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.SpellingBook?,
) -> Int32 {
  guard left is Some(a) else { return -1 }
  guard right is Some(b) else { return -1 }
  a.island_page(first, last, b).unwrap_or(-1)
}

///|
#export_name("fitIsland")
pub fn fit_island(
  left : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  right : @citation.ReflowPage?,
) -> FixedArray[Int32] {
  guard left is Some(a) else { return [] }
  guard right is Some(b) else { return [] }
  guard a.fit_island(first, last, b) is Some((i, j)) else { return [] }
  [i, j]
}
