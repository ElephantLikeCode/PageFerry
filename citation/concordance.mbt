///|
/// Reader decisions are separate from the proposed location. In particular,
/// an unresolved row with a destination is still only a candidate.
#derive(Eq)
pub(all) enum Decision {
  Pending
  Kept
  Automatic
  Skipped
}

///|
/// An allowlist of evidence that can be displayed beside one candidate.
#derive(Eq)
pub(all) enum Evidence {
  Sequence
  PageRange
  Typography
  StatusChange
  DateChange
}

///|
/// Discard evidence after a manual move or a change of candidate. A
/// publication or print claim also needs the two observed heading lines.
pub fn evidence(
  reason : String,
  original : Bool,
  witnessed : Bool,
) -> Evidence? {
  if !original {
    return None
  }
  match reason {
    "folio_sequence" => Some(Sequence)
    "folio_imprint" if witnessed => Some(PageRange)
    "folio_print" if witnessed => Some(Typography)
    "folio_publication" if witnessed => Some(StatusChange)
    "folio_dateline" if witnessed => Some(DateChange)
    _ => None
  }
}

///|
pub fn Evidence::message(self : Evidence) -> String {
  match self {
    Sequence =>
      "两版各有连续五页的印刷页码与页序吻合。所选文字和两侧原文相同。"
    PageRange =>
      "论文集的起止页码变了。两版的页脚连续，正文在去除出版行和页码后相同。"
    Typography =>
      "页首有连字排印差异。已核对整页文字，另行检查了省略的页码。"
    StatusChange =>
      "论文的发表状态有变化。预印本编号、题名开头和所选文字两侧已核对。"
    DateChange =>
      "预印本日期有变化。预印本编号、题名开头和所选文字两侧已核对。"
  }
}

///|
/// Zero-based physical pages, inclusive. A negative first page is unknown.
/// Only the text displayed for the citation belongs here.
#derive(FromJson)
pub(all) struct Excerpt {
  first : Int32
  last : Int32
  text : String
}

///|
/// Deliberately has no field for a filename, author, comment, reply,
/// attachment or arbitrary explanation. Headings are untrusted PDF text.
pub(all) struct Entry {
  decision : Decision
  source : Excerpt
  target : Excerpt?
  visual : Bool
  proof : Evidence?
  headings : (String, String)?
}

///|
fn page_range(item : Excerpt) -> String {
  if item.first < 0 || item.first >= 2147483647 {
    return "位置不详"
  }
  let start = (item.first + 1).to_string()
  let pages = if item.last > item.first && item.last < 2147483647 {
    start + "–" + (item.last + 1).to_string()
  } else {
    start
  }
  "第 " + pages + " 页"
}

///|
fn section_title(decision : Decision) -> String {
  match decision {
    Pending => "待核对"
    Kept => "确认保留"
    Automatic => "自动迁移"
    Skipped => "已跳过"
  }
}

///|
fn block(lines : Array[String], name : String, content : String) -> Unit {
  if content != "" {
    lines.push("    " + name + "　" + content)
  }
}

///|
fn render_entry(out : Array[String], entry : Entry, id : Int32) -> Unit {
  let other = if entry.decision == Pending { "候选" } else { "新版" }
  let suffix = match (entry.decision, entry.target) {
    (Skipped, _) => ""
    (_, None) => " · 未定位"
    (_, Some(t)) => " → " + other + page_range(t)
  }
  out.push(
    "### " + id.to_string() + " · 旧版" + page_range(entry.source) + suffix,
  )
  out.push("")
  if entry.decision == Skipped {
    return
  }
  let a = if entry.visual { "" } else { literal(entry.source.text) }
  let b = match entry.target {
    Some(t) if !entry.visual => literal(t.text)
    _ => ""
  }
  // An unresolved heading takes precedence over a number inside the
  // excerpt. Report evidence only if a target actually exists.
  if entry.headings is None || entry.proof is Some(_) {
    let change = number_caption(a, b)
    if change != "" {
      out.push("数字有变　" + change)
      out.push("")
    }
  }
  if entry.target is Some(_) {
    if entry.proof is Some(reason) {
      out.push(reason.message())
      out.push("")
    }
    if entry.headings is Some((old, next)) {
      block(out, "旧版页首", literal(old))
      block(out, other + "页首", literal(next))
    }
  }
  if entry.visual {
    out.push("图形或非连续标记，请查看原页。")
  } else {
    block(out, "旧版", a)
    block(out, other, b)
    if a == "" && b == "" {
      out.push("请查看原页。")
    }
  }
  out.push("")
}

///|
/// Render a Chinese Markdown concordance. Preserve the input ordinal
/// within each decision group. A skipped item contributes only its old
/// page number. Excerpts may still contain confidential source material.
pub fn concordance(rows : Array[Entry]) -> String {
  let order = [Pending, Kept, Automatic, Skipped]
  let totals : Array[String] = []
  let sections : Array[Array[Int32]] = []
  for decision in order {
    let ids = []
    for i, row in rows {
      if row.decision == decision {
        ids.push(i)
      }
    }
    totals.push(
      section_title(decision) + " " + ids.length().to_string() + " 条",
    )
    sections.push(ids)
  }
  let out = [
    "# 页渡 · 引文对照",
    "",
    totals.join("，") + "。",
    "",
    "页码按 PDF 页序从 1 起算。待核对项只列候选位置。跳过项只列旧版页码。",
    "",
    "〔〕标识有上下文的选区。空白已合并，长引文截至 640 字符。摘录可能包含敏感原文，引用前请复核 PDF。",
    "",
  ]
  for i, ids in sections {
    if ids.is_empty() {
      continue
    }
    out.push(
      "## " + section_title(order[i]) + "（" + ids.length().to_string() + "）",
    )
    out.push("")
    for index in ids {
      render_entry(out, rows[index], index + 1)
    }
  }
  out.join("\n")
}
