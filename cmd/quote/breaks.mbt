///|
/// Read a literal old quote and one printed page, with real line endings.
/// No flags from the alignment mode are ignored here.
priv struct SearchInput {
  quote : String
  page : String
  json : Bool
}

///|
fn parse_breaks(args : Array[String]) -> SearchInput? {
  if args.length() == 0 || args[0] != "--breaks" {
    return None
  }
  let mut i = 1
  let mut quote = None
  let mut page = None
  let mut json = false
  while i < args.length() {
    let key = args[i]
    i += 1
    if key == "--json" && !json {
      json = true
      continue
    }
    guard i < args.length() else { return None }
    match key {
      "--quote" if quote is None => quote = Some(args[i])
      "--after" if page is None => page = Some(args[i])
      _ => return None
    }
    i += 1
  }
  match (quote, page) {
    (None, None) =>
      Some({
        quote: "long-term drift in the tide gauge after recalibration",
        page: "The West Pier log shows no evidence of long-term drift in the tide gauge after recalibration.\nA second visit to the East Pier confirmed the long-\nterm drift in the tide gauge after recalibra-\ntion.",
        json,
      })
    (Some(quote), Some(page)) => Some({ quote, page, json, })
    _ => None
  }
}

///|
#derive(ToJson)
priv struct Dash {
  earlier : Bool
  offset : Int32
  retained : Bool
  reading : String
}

///|
#derive(ToJson)
priv struct Match {
  start : Int32
  end : Int32
  printed : String
  joined : Bool
  unknown_letter : Bool
  breaks : Array[Dash]
}

///|
#derive(ToJson)
priv struct CheckList {
  candidates : Array[Match]
  truncated : Bool
}

///|
/// Offsets for earlier dashes are relative to the quote, later dashes
/// to the entire page. Preserve the original glyphs of a retained dash.
fn break_list(opts : SearchInput) -> Result[CheckList, @proofread.SearchError] {
  let found = match @proofread.find_with_compounds(opts.page, opts.quote) {
    Err(e) => return Err(e)
    Ok(hits) => hits
  }
  let candidates = found.hits.map(fn(hit) {
    let printed = opts.page[hit.start:hit.end].to_owned()
    let marks = @proofread.explain_compounds(opts.quote, printed)
    let breaks : Array[Dash] = marks.map(fn(mark) {
      let s = if mark.in_earlier { opts.quote } else { printed }
      let glue = if mark.retain {
        s[mark.offset:mark.offset + 1].to_owned()
      } else {
        ""
      }
      {
        earlier: mark.in_earlier,
        offset: mark.offset + (if mark.in_earlier { 0 } else { hit.start }),
        retained: mark.retain,
        reading: mark.left + glue + mark.right,
      }
    })
    Match::{
      start: hit.start,
      end: hit.end,
      printed,
      joined: hit.joined,
      unknown_letter: hit.unknown_letter,
      breaks,
    }
  })
  Ok({ candidates, truncated: found.truncated, })
}

///|
fn show_breaks(opts : SearchInput) -> Unit {
  let report = match break_list(opts) {
    Ok(result) => result
    Err(err) => {
      println(
        match err {
          PageTooLong => "单页过长，请分段检查。"
          TooManyBreaks => "行尾标记过多，请分段检查。"
          BadQuoteLength =>
            "请检查选区长度，整理空白后应为 8 到 440 个 UTF-16 单元。"
          UnsafeText => "存在无法辨读的字符，请核对原页。"
          BadLimit => "显示数量超出限制。"
        },
      )
      @env.exit(2)
    }
  }
  if opts.json {
    println(@json.ToJson::to_json(report).stringify())
    return
  }
  println("旧版选区　" + opts.quote)
  println("找到 \{report.candidates.length()} 处，请逐处核对。")
  for i, c in report.candidates {
    println("候选 \{i + 1}　[\{c.start}, \{c.end})")
    let mut left = c.start
    let mut right = c.end
    while left > 0 && left > c.start - 48 && opts.page[left - 1].to_int() != 10 {
      left -= 1
    }
    if left > 0 && opts.page[left].to_int() is (0xdc00..<=0xdfff) {
      left -= 1
    }
    while right < opts.page.length() &&
          right < c.end + 30 &&
          opts.page[right].to_int() != 10 {
      right += 1
    }
    if right < opts.page.length() &&
      opts.page[right].to_int() is (0xdc00..<=0xdfff) {
      right += 1
    }
    println(
      opts.page[left:c.start].to_owned() +
      "〔" +
      c.printed +
      "〕" +
      opts.page[c.end:right].to_owned(),
    )
    for mark in c.breaks {
      let act = if mark.retained { "保留" } else { "拼回" }
      let side = if mark.earlier { "旧版选区" } else { "新版页面" }
      println(
        "    " + act + " " + mark.reading + "　" + side + " \{mark.offset}",
      )
    }
    if c.unknown_letter {
      println("    旧版有一个字无法辨读，请对照原件。")
    }
    if c.joined && c.breaks.is_empty() {
      println("    可能有行末断词，请对照原件。")
    }
  }
  if report.truncated {
    println("只显示了部分位置。")
  }
}
