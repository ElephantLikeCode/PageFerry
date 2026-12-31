///|
#export_name("uniqueHeading")
pub fn unique_heading(book : @citation.SpellingBook?, name : String) -> Bool {
  guard book is Some(t) else { return false }
  t.unique_heading(name)
}
