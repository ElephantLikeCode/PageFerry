///|
#export_name("reviewQuote")
pub fn review_quote(
  x : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  y : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> Bool {
  guard x is Some(a) else { return false }
  guard y is Some(b) else { return false }
  a.review_quote(first, last, b, start, end)
}
