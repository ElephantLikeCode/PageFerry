///|
#export_name("supportedQuotation")
pub fn supported_quotation(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
) -> Bool {
  guard a is Some(s) else { return false }
  guard b is Some(t) else { return false }
  s.supported_quotation(first, last, t, start, end)
}
