///|
#export_name("anchorBook")
pub fn create(pages : FixedArray[String]) -> @probe.Book? {
  @probe.Book::new(pages)
}

///|
#export_name("checkAnchors")
pub fn compare(
  a : @probe.Book?,
  i : FixedArray[Int32],
  b : @probe.Book?,
  j : FixedArray[Int32],
) -> FixedArray[Int32] {
  guard a is Some(old) else { return [] }
  guard b is Some(fresh) else { return [] }
  if i.length() != 3 || j.length() != 3 {
    return []
  }
  guard @probe.check(old, { page: i[0], start: i[1], end: i[2], }, fresh, {
      page: j[0],
      start: j[1],
      end: j[2],
    })
    is Some(info) else {
    return []
  }
  [info.before, info.after, if info.also_inline { 1 } else { 0 }]
}
