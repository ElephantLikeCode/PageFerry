///|
#export_name("commonChapter")
pub fn common_chapter(
  a : @citation.SpellingBook?,
  left : FixedArray[@citation.TitleSheet?],
  b : @citation.SpellingBook?,
  right : FixedArray[@citation.TitleSheet?],
  title : String,
) -> String {
  guard a is Some(x) else { return "" }
  guard b is Some(y) else { return "" }
  @citation.common_chapter(x, left, y, right, title).unwrap_or("")
}
