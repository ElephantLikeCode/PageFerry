///|
#export_name("repeatedReviews")
pub fn repeated_reviews(
  titles : FixedArray[FixedArray[String]],
) -> @proofread.RepeatedReview? {
  @proofread.repeated_reviews(titles)
}

///|
#export_name("echoHeadings")
pub fn echo_headings(
  data : @proofread.RepeatedReview?,
  page : Int32,
  line : Int32,
) -> String {
  guard data is Some(value) else { return "[]" }
  @json.ToJson::to_json(
    value.headings(page, line).map(h => (h.page, h.line, h.literal)),
  ).stringify()
}
