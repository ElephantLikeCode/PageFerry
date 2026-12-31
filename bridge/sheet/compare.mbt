///|
fn layout(view : @manual.Passage) -> FixedArray[Int32] {
  let marks = view.changes
  let parts = FixedArray::make(3 + marks.length() * 2, 0)
  parts[0] = view.start
  parts[1] = view.end
  parts[2] = if view.anchored { 1 } else { 0 }
  for i, change in marks {
    parts[3 + 2 * i] = change.0
    parts[4 + 2 * i] = change.1
  }
  parts
}

///|
#export_name("passages")
pub fn passages(
  a : String,
  b : String,
  region : Int32,
) -> FixedArray[FixedArray[Int32]] {
  let area : @manual.Region = match region {
    -1 => Before
    0 => Selected
    1 => After
    _ => return []
  }
  guard @manual.compare(a, b, area) is Some((l, r)) else { return [] }
  [layout(l), layout(r)]
}
