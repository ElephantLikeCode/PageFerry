///|
#export_name("sameTitleRun")
pub fn same_title_run(
  a : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  b : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  title : String,
) -> Bool {
  guard a is Some(u) else { return false }
  guard b is Some(v) else { return false }
  u.same_title_run(first, last, v, start, end, title)
}
