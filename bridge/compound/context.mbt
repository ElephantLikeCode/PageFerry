///|
#export_name("compoundContext")
pub fn compound_context(
  before : String,
  old : String,
  after : String,
  left : String,
  new : String,
  right : String,
) -> FixedArray[String] {
  match
    @reading.printed_context({ before, selected: old, after, }, {
      before: left,
      selected: new,
      after: right,
    }) {
    Some(t) => [t.before, t.selected, t.after]
    None => []
  }
}
