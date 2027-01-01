///|
/// Export a reading list in English. Original passages, bylines and replies
/// can be in any language. Keep the same escaping and page checks as the
/// Chinese renderer. Labels are emitted separately from user-supplied text.
pub fn notes_markdown_en(source : SourceNotes) -> String {
  let info = inventory(source)
  let out = StringBuilder()
  out.write_string("# Reading notes\n\n")
  out.write_string("**Source** " + markdown_safe(source.title) + "\n\n")
  out.write_string(
    "Annotations: \{info.total} · Annotated pages: \{info.annotated_pages} · Replies: \{info.replies}\n\n",
  )
  out.write_string("Page numbers follow the PDF file order.\n\n")
  if info.partial {
    out.write_string(
      "Some pages could not be read. Check the original before quoting.\n\n",
    )
  }
  let mut current = -1
  let mut index = 0
  for item in source.entries {
    if item.page < 0 || item.page >= source.page_count {
      continue
    }
    if current != item.page {
      current = item.page
      out.write_string("## Page \{current+1}\n\n")
    }
    index += 1
    let kind = match item.kind {
      "Text" => "Sticky note"
      "FreeText" => "Text box"
      "StrikeOut" => "Strikethrough"
      "Squiggly" => "Wavy underline"
      "Square" => "Rectangle"
      "" => "Annotation"
      _ => markdown_safe(item.kind)
    }
    out.write_string("### \{index} · " + kind + "\n\n")
    if !item.quote.is_empty() {
      for line in item.quote.split("\n") {
        out.write_string("> " + markdown_safe(line.to_owned()) + "\n")
      }
      out.write_string("\n")
    }
    match item.issue {
      "" | "standalone" => ()
      "shape" =>
        out.write_string("Text only. See the original for the drawing.\n\n")
      "geometry" =>
        out.write_string("Check the selection boundaries on the page.\n\n")
      _ =>
        out.write_string("No continuous passage found. Check the original.\n\n")
    }
    if !item.note.author.is_empty() || !item.note.body.is_empty() {
      message_en(out, item.note)
    }
    for reply in item.replies {
      out.write_string("- Reply · ")
      message_en(out, reply)
    }
  }
  out.to_string()
}

///|
fn message_en(out : StringBuilder, msg : Message) -> Unit {
  let byline = if msg.author.is_empty() {
    "Unsigned"
  } else {
    markdown_safe(msg.author)
  }
  let text = if msg.body.is_empty() {
    "(No note)"
  } else {
    markdown_safe(msg.body)
  }
  out.write_string("**" + byline + "** " + text + "\n\n")
}
