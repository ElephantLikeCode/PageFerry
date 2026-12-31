///|
/// Empty means that this check has no evidence, not agreement.
#export_name("listChange")
pub fn compare_lists(
  old : @section.Chapters?,
  p : Int32,
  k : Int32,
  current : @section.Chapters?,
  q : Int32,
  l : Int32,
) -> String {
  guard old is Some(a) && current is Some(b) else { return "" }
  guard a.compare_lists(p, k, b, q, l) is Some(c) else { return "" }
  @json.ToJson::to_json(
    (
      c.entering_reply,
      c.before.map(t => (t.page, t.line, t.literal)),
      c.after.map(t => (t.page, t.line, t.literal)),
    ),
  ).stringify()
}
