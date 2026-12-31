///|
#export_name("reviewOutline")
pub fn review_outline(
  lines : FixedArray[FixedArray[String]],
) -> @proofread.ReviewOutline? {
  @proofread.review_outline(lines)
}

///|
#export_name("reviewChange")
pub fn review_change(
  a : @proofread.ReviewOutline?,
  p : Int32,
  k : Int32,
  b : @proofread.ReviewOutline?,
  q : Int32,
  l : Int32,
) -> String {
  guard a is Some(first) else { return "" }
  guard b is Some(last) else { return "" }
  match first.change(p, k, last, q, l) {
    Some(EnteredResponse) => "entered_reply"
    Some(LeftResponse) => "left_reply"
    Some(ChangedReviewer) => "changed_reviewer"
    Some(ChangedAdvice) => "changed_advice"
    Some(NoChange) | None => ""
  }
}

///|
#export_name("reviewLabels")
pub fn review_labels(
  outline : @proofread.ReviewOutline?,
  p : Int32,
  line : Int32,
) -> String {
  guard outline is Some(index) else { return "[]" }
  @json.ToJson::to_json(
    index.headings(p, line).map(h => (h.page, h.line, h.literal)),
  ).stringify()
}

///|
#export_name("reviewSection")
pub fn review_section(
  outline : @proofread.ReviewOutline?,
  p : Int32,
  k : Int32,
) -> String {
  guard outline is Some(index) else { return "" }
  match index.section(p, k) {
    Some(ReportText) => "report"
    Some(ReplyText) => "reply"
    Some(AdviceText) => "advice"
    None => ""
  }
}
