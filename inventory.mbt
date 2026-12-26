///|
/// An annotation inventory is useful before any second version is chosen.
/// The collector accepts only text and 0-based pages. No filesystem access,
/// PDF dictionaries or links to an external note database are required.
#derive(FromJson, ToJson)
pub(all) struct Message {
  author : String
  body : String
}

///|
#derive(FromJson, ToJson)
pub(all) struct Entry {
  page : Int32
  kind : String
  issue : String
  quote : String
  note : Message
  replies : Array[Message]
}

///|
#derive(FromJson)
pub(all) struct SourceNotes {
  title : String
  page_count : Int32
  empty : Int32
  failed : Int32
  entries : Array[Entry]
}

///|
#derive(ToJson)
pub(all) struct Inventory {
  annotated_pages : Int32
  anchored : Int32
  manual : Int32
  other : Int32
  total : Int32
  replies : Int32
  no_text : Bool
  partial : Bool
}

///|
/// "anchored" is an observation about the old file only. It does not
/// predict whether the new edition will contain the same text.
pub fn inventory(source : SourceNotes) -> Inventory {
  let pages : Map[Int32, Bool] = Map([])
  let mut count = 0
  let mut anchored = 0
  let mut other = 0
  let mut replies = 0
  for x in source.entries {
    if x.page < 0 || x.page >= source.page_count {
      continue
    }
    pages[x.page] = true
    replies += x.replies.length()
    count += 1
    if x.issue == "shape" {
      other += 1
    } else if x.issue == "" && !x.quote.is_empty() {
      anchored += 1
    }
  }
  {
    annotated_pages: pages.length(),
    anchored,
    manual: count - other - anchored,
    other,
    total: count,
    replies,
    no_text: source.empty >= source.page_count,
    partial: source.failed > 0,
  }
}

///|
/// Source text is untrusted. Escape Markdown syntax and raw HTML rather
/// than letting the PDF supply markup or image references.
fn markdown_safe(text : String) -> String {
  let s = StringBuilder()
  for c in text {
    match c {
      '<' => s.write_string("&lt;")
      '>' => s.write_string("&gt;")
      '&' => s.write_string("&amp;")
      '\n' | '\r' | '\t' => s.write_char(' ')
      '\\' | '`' | '*' | '_' | '[' | ']' | '#' | '!' | '|' | '~' | '$' => {
        s.write_char('\\')
        s.write_char(c)
      }
      _ => if c.to_int() >= 32 { s.write_char(c) }
    }
  }
  s.to_string()
}

///|
fn emit_message(target : StringBuilder, m : Message, reply : Bool) -> Unit {
  if m.author.is_empty() && m.body.is_empty() && !reply {
    return
  }
  let who = if m.author.is_empty() {
    "未署名"
  } else {
    markdown_safe(m.author)
  }
  let body = if m.body.is_empty() {
    "（无文字笔记）"
  } else {
    markdown_safe(m.body)
  }
  let prefix = if reply { "- 回复 · " } else { "" }
  target.write_string(prefix + "**" + who + "**　" + body + "\n\n")
}

///|
fn kind_name(t : String) -> String {
  match t {
    "Highlight" => "高亮"
    "Underline" => "下划线"
    "Squiggly" => "波浪线"
    "StrikeOut" => "删除线"
    "Text" => "便签"
    "FreeText" => "文本框"
    "Stamp" => "图章"
    "Ink" => "手写"
    "Circle" => "圆形"
    "Square" => "矩形"
    _ => markdown_safe(t)
  }
}

///|
/// The portable text file intentionally contains annotations, not complete
/// pages. Invalid page numbers cannot silently turn into misleading headings.
pub fn notes_markdown(source : SourceNotes) -> String {
  let info = inventory(source)
  let out = StringBuilder()
  out.write_string("# 阅读摘录\n\n")
  out.write_string("**来源**　" + markdown_safe(source.title) + "\n\n")
  out.write_string(
    "共 \{info.total} 条批注，分布在 \{info.annotated_pages} 页，另有 \{info.replies} 条回复。页码按 PDF 文件顺序。\n\n",
  )
  if info.partial {
    out.write_string(
      "部分页面未能提取文字，请对照原页补充核查。\n\n",
    )
  }
  let mut current = -1
  let mut index = 0
  for x in source.entries {
    if x.page < 0 || x.page >= source.page_count {
      continue
    }
    if x.page != current {
      current = x.page
      out.write_string("## 第 \{current+1} 页\n\n")
    }
    index += 1
    let name = kind_name(x.kind)
    out.write_string("### \{index} · " + name + "\n\n")
    if !x.quote.is_empty() {
      for line in x.quote.split("\n") {
        out.write_string("> " + markdown_safe(line.to_owned()) + "\n")
      }
      out.write_string("\n")
    }
    match x.issue {
      "" | "standalone" => ()
      "shape" =>
        out.write_string("仅记录文字，图形请查看原文件。\n\n")
      "geometry" => out.write_string("请对照原页核查摘录边界。\n\n")
      _ => out.write_string("未提取连续原文，请查看原页。\n\n")
    }
    emit_message(out, x.note, false)
    for reply in x.replies {
      emit_message(out, reply, true)
    }
  }
  out.to_string()
}
