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
  VolumePages
  VerifiedExtent
  DateStyle
  TableStyle
  BodyLigatures
  DiscretionaryBreak
  WordFamily
  VerifiedParagraph
  RetainedHyphen
  SymbolBoundary
  ParallelQuote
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
    "folio_sequence" | "folio_running" => Some(Sequence)
    "folio_imprint" if witnessed => Some(PageRange)
    "folio_print" if witnessed => Some(Typography)
    "folio_publication" if witnessed => Some(StatusChange)
    "folio_dateline" if witnessed => Some(DateChange)
    "page_series" if witnessed => Some(VolumePages)
    "full_imprint" if witnessed => Some(VerifiedExtent)
    "calendar_style" if witnessed => Some(DateStyle)
    "caption_style" if witnessed => Some(TableStyle)
    "reset_type" => Some(BodyLigatures)
    "split_witness" => Some(DiscretionaryBreak)
    "family_witness" => Some(WordFamily)
    "paragraph_proof" => Some(VerifiedParagraph)
    "retained_hyphen" => Some(RetainedHyphen)
    "parallel_quote" => Some(ParallelQuote)
    "symbol_boundary" => Some(SymbolBoundary)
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
    VolumePages =>
      "论文集页码调整了。两版各有五个连续页脚与起始页吻合，题名、引文和两侧文字一致。"
    VerifiedExtent =>
      "两版卷页范围不同。各自的开头和末尾五个页码与总页数相符，已核对日期、题名与引文位置。"
    DateStyle =>
      "日期范围的排印变了。起止日期、版权行、题名与选区前后文一致。"
    TableStyle =>
      "图表标题的大小写或句末标点有变化。编号相同，标题以下文字已逐段核对。"
    BodyLigatures =>
      "引文中有印刷连字。展开连字后两侧原文一致，这一段在两版中均只出现一次。"
    DiscretionaryBreak =>
      "选区附近有行末断字。核对了原词拼写、上下文和换行处的字形位置。"
    RetainedHyphen =>
      "两版都有带连字符的完整拼写。换行的位置变了，连字符保留。"
    ParallelQuote =>
      "另一页也有这段文字，前后文更接近旧版。可能是原文与引文并存，请核对两处各自的来源。"
    SymbolBoundary =>
      "旧版的划线伸到了下一个符号，候选位置可能少选了它。请对照两页的公式。"
    VerifiedParagraph =>
      "高亮文字一致。前后各有一段原文，在两版中都只出现一次。"
    WordFamily =>
      "一版有完整拼写，另一版只见断开的词。两版均有相同词干和另一词形，已核对长段上下文。"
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
    } else {
      let cue = cue_caption(a, b)
      if cue != "" {
        out.push(cue)
        out.push("")
      }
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
