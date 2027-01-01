///|
#export_name("readingListEn")
pub fn reading_list_en(input : String) -> String {
  let src : @core.SourceNotes = @json.from_json(@json.parse(input)) catch {
    _ => return ""
  }
  @core.notes_markdown_en(src)
}
