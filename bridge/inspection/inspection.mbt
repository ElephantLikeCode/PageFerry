///|
#export_name("newInspection")
pub fn create(size : Int32) -> @checks.Inspection? {
  @checks.Inspection::new(size)
}

///|
#export_name("draw")
pub fn draw(sample : @checks.Inspection?, words : FixedArray[Int32]) -> Bool {
  guard sample is Some(q) else { return false }
  q.draw(words)
}

///|
#export_name("active")
pub fn active(sample : @checks.Inspection?) -> Int32 {
  guard sample is Some(q) else { return -1 }
  q.next().unwrap_or(-1)
}

///|
#export_name("record")
pub fn record(sample : @checks.Inspection?, index : Int32, keep : Bool) -> Bool {
  guard sample is Some(q) else { return false }
  q.record(index, if keep { Confirmed } else { Returned })
}

///|
#export_name("matches")
pub fn matches(
  sample : @checks.Inspection?,
  index : Int32,
  automatic : Bool,
) -> Bool {
  guard sample is Some(q) else { return false }
  q.expects(index, automatic)
}

///|
#export_name("summary")
pub fn summary(sample : @checks.Inspection?) -> String {
  guard sample is Some(q) else { return "" }
  @json.ToJson::to_json(q.progress()).stringify()
}

///|
#export_name("report")
pub fn report(sample : @checks.Inspection?) -> String {
  guard sample is Some(q) else { return "" }
  q.report().stringify()
}
