///|
#export_name("responsePlates")
pub fn response_plates(
  titles : FixedArray[FixedArray[String]],
) -> @proofread.ResponsePlates? {
  @proofread.response_plates(titles)
}

///|
#export_name("plateHeadings")
pub fn plate_headings(
  data : @proofread.ResponsePlates?,
  page : Int32,
  line : Int32,
) -> String {
  guard data is Some(value) else { return "[]" }
  @json.ToJson::to_json(
    value.headings(page, line).map(h => (h.page, h.line, h.literal)),
  ).stringify()
}
