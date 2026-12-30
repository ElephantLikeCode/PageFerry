///|
/// A local, dependency-free consumer. Each --before or --after represents
/// one physical page. Never pass sensitive documents via shell history.
priv struct Options {
  before : Array[String]
  after : Array[String]
  exact : String
  prefix : String
  suffix : String
  json : Bool
}

///|
fn parse(args : Array[String]) -> Options? {
  let before = []
  let after = []
  let mut exact = None
  let mut prefix = None
  let mut suffix = None
  let mut json = false
  let mut i = 0
  while i < args.length() {
    let key = args[i]
    i += 1
    if key == "--json" && !json {
      json = true
      continue
    }
    if i == args.length() {
      return None
    }
    let value = args[i]
    i += 1
    match key {
      "--before" => before.push(value)
      "--after" => after.push(value)
      "--quote" if exact is None => exact = Some(value)
      "--prefix" if prefix is None => prefix = Some(value)
      "--suffix" if suffix is None => suffix = Some(value)
      _ => return None
    }
  }
  if before.is_empty() &&
    after.is_empty() &&
    exact is None &&
    prefix is None &&
    suffix is None {
    return Some({
      before: ["At the inlet, the median error was 3.2 mm."],
      after: [
        "A new introductory page.", "At the inlet, the median error was 5.2 mm.",
      ],
      exact: "median error",
      prefix: "",
      suffix: "",
      json,
    })
  }
  if before.is_empty() || after.is_empty() {
    return None
  }
  guard exact is Some(quote) else { return None }
  Some({
    before,
    after,
    exact: quote,
    prefix: prefix.unwrap_or(""),
    suffix: suffix.unwrap_or(""),
    json,
  })
}

///|
fn guidance(err : @plaintext.InputError) -> String {
  match err {
    NoPages => "请提供两版文字。"
    InvalidPage => "找不到指定的旧版页。"
    EmptySelection => "引文不能为空。"
    InvalidBoundary =>
      "请检查引文边界，不要选中首尾空白或半个字符。"
    MissingSource =>
      "旧版中找不到这段引文，请核对原文和上下文。"
    AmbiguousSource =>
      "旧版中有多处命中，请用 --prefix 或 --suffix 指定紧邻原文。"
    LimitExceeded => "超过长度限制，请缩短引文或分批处理。"
  }
}

///|
fn description(difference : @plaintext.Difference) -> String {
  match difference {
    SameWindow => "所选原文和相邻片段相同"
    EditedSelection => "选中文字或空白有改动"
    EditedContext => "选中文字相同，邻近文字有改动"
    SplitPage => "新版选区跨页"
  }
}

///|
fn usage() -> Unit {
  println(
    "moon run cmd/quote --target wasm-gc -- --breaks [--quote TEXT --after PAGE] [--json]",
  )
  println(
    "moon run cmd/quote --target wasm-gc -- --before OLD --after NEW --quote TEXT",
  )
  println(
    "可重复使用 --before 和 --after 逐页传入文字。另可选 --prefix、--suffix、--json。",
  )
  println(
    "不带参数时使用内置样例。命令行可能保留历史，请勿输入敏感原文。",
  )
}

///|
#cfg(target="js")
fn arguments() -> Array[String] {
  @env.args().iter().drop(2).collect()
}

///|
#cfg(not(target="js"))
fn arguments() -> Array[String] {
  @env.args().iter().drop(1).collect()
}

///|
fn main {
  let args = arguments()
  if args.length() == 1 && args[0] == "--help" {
    usage()
    return
  }
  if parse_breaks(args) is Some(opts) {
    show_breaks(opts)
    return
  }
  guard parse(args) is Some(opts) else {
    usage()
    @env.exit(2)
  }
  let report = match
    @plaintext.compare(
      opts.before,
      opts.after,
      opts.exact,
      prefix=opts.prefix,
      suffix=opts.suffix,
    ) {
    Ok(result) => result
    Err(err) => {
      println(guidance(err))
      @env.exit(2)
    }
  }
  if opts.json {
    println(@json.ToJson::to_json(report).stringify())
    return
  }
  let n = report.candidates.length()
  if n == 0 {
    if report.entry() is Some(entry) {
      println(@citation.concordance([entry]))
    }
    println("未找到可显示的候选位置。")
  } else {
    // Several candidates describe one annotation. Do not count them as
    // several marks or silently convert the top candidate into a decision.
    if n == 1 && report.entry(index=0) is Some(entry) {
      println(@citation.concordance([entry]))
    } else {
      println("旧版第 \{report.source.page+1} 页　" + report.excerpt)
    }
    for i, c in report.candidates {
      println(
        "候选 \{i+1}　新版第 \{c.target.page+1} 页　" +
        description(c.difference),
      )
      if n > 1 {
        println("    " + c.excerpt)
        if c.numeric_change != "" {
          println("    数字有变　" + c.numeric_change)
        }
      }
    }
  }
  if report.invalid_boundaries > 0 {
    println("部分候选边界无效，已留待人工检查。")
  }
}
