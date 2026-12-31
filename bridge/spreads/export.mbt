///|
#export_name("locateEdit")
pub fn locate_edit(
  page : String,
  start : Int32,
  end : Int32,
  lead : String,
  marked : String,
  tail : String,
  side : Int32,
) -> FixedArray[Int32] {
  let area : @manual.Region = match side {
    -1 => Before
    1 => After
    _ => return []
  }
  guard @manual.locate_edit(page, start, end, lead, marked, tail, area)
    is Some((a, b)) else {
    return []
  }
  [a, b]
}

///|
#export_name("pageVariant")
pub fn page_variant(old : String, revised : String, side : Int32) -> String {
  if old.length() > 320 || revised.length() > 320 || (side != 1 && side != -1) {
    return ""
  }
  guard @front.excerpt_change(old, revised, side < 0) is Some(v) else {
    return ""
  }
  @json.ToJson::to_json(v).stringify()
}
