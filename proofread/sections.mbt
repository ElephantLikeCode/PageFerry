///|
/// A one-line cue has to be present in the document. Avoid using the
/// first capitalized sentence, a running page number or a person's name.
fn heading_key(line : String) -> String {
  let text = line.trim().to_owned().to_lower()
  if text.has_suffix(":") || text.has_suffix("：") {
    text[:text.length() - 1].trim().to_owned()
  } else {
    text
  }
}

///|
/// Accept small decimal section numbers and single-letter appendix labels.
/// Printed identifiers keep their original spelling.
fn heading_number(s : StringView, letter~ : Bool) -> Bool {
  if s.length() == 0 || s.length() > 12 {
    return false
  }
  if letter && s.length() == 1 && s[0].to_int() is (97..<=122) {
    return true
  }
  let mut digits = 0
  for ch in s {
    if ch.to_int() is (48..<=57) {
      digits += 1
      if digits > 3 {
        return false
      }
    } else if letter && ch == '.' && digits > 0 {
      digits = 0
    } else {
      return false
    }
  }
  digits > 0
}

///|
fn named_section(line : String) -> Bool {
  match line {
    "author response"
    | "author reply"
    | "authors' response"
    | "authors’ response"
    | "response to reviewers"
    | "response to the reviewers"
    | "point-by-point response"
    | "decision letter"
    | "editor's decision"
    | "editor’s decision"
    | "editorial decision"
    | "rebuttal"
    | "作者回复"
    | "作者答复"
    | "作者回应"
    | "回复审稿人"
    | "编辑决定"
    | "appendix"
    | "supplementary material"
    | "supplementary information"
    | "附录"
    | "补充材料"
    | "修订记录" => true
    _ => {
      for
        label in ["appendix ", "section ", "chapter ", "part ", "附录", "第"] {
        if line.has_prefix(label[:]) {
          let mut stop = line.length()
          if label == "第" {
            if !(line.has_suffix("章") ||
              line.has_suffix("节") ||
              line.has_suffix("条")) {
              return false
            }
            stop -= 1
          }
          return heading_number(
            line[label.length():stop].trim(),
            letter=label != "第",
          )
        }
      }
      false
    }
  }
}

///|
fn review_heading(line : String) -> Bool {
  if line
    is ("审稿意见"
    | "评审意见"
    | "审稿人意见"
    | "reviewer comments"
    | "reviewer report") {
    return true
  }
  for
    prefix in [
      "reviewer #", "reviewer ", "referee #", "referee ", "审稿人", "评审人",
    ] {
    if line.has_prefix(prefix[:]) {
      let part = line[prefix.length():].trim()
      let ending = " (public review)"
      let stop = if part.has_suffix(ending[:]) {
        part.length() - ending.length()
      } else {
        part.length()
      }
      return heading_number(part[:stop].trim(), letter=false)
    }
  }
  false
}

///|
/// The caller supplies whole preceding lines on this page only. Stop
/// carrying the detail forward when a new parent heading is encountered.
fn local_headings(text : String) -> (String, String) {
  let mut parent = ""
  let mut detail = ""
  let mut count = 0
  for line in text.split("\n") {
    count += 1
    if count > 48 {
      return ("", "")
    }
    let trimmed = line.trim()
    if trimmed.length() < 2 || trimmed.length() > 60 {
      continue
    }
    let literal = trimmed.to_owned()
    let key = heading_key(literal)
    if named_section(key) {
      parent = literal
      detail = ""
    } else if review_heading(key) {
      detail = literal
    }
  }
  (parent, detail)
}

///|
/// Show a distinguishing printed heading next to repeated quotations.
/// Pass the preceding complete lines of the old selection first, then
/// two to twelve same-page prefixes for the new locations (at most 48
/// lines and 4,800 UTF-16 units each). The positions may be on different
/// pages. Never concatenate pages. No input is a note or a filename.
///
/// Entries are literal lines, or an empty string where there is no
/// evidence. An empty array means that no two destinations can be told
/// apart this way. Case and a trailing colon do not count as differences.
/// This hint does not parse the document outline, select a match or assert
/// who authored a quotation.
pub fn heading_cues(above : FixedArray[String]) -> FixedArray[String] {
  if above.length() < 3 || above.length() > 13 {
    return []
  }
  let headings = []
  for s in above {
    if s.length() > 4800 {
      return []
    }
    for ch in s {
      if ch.to_int()
        is (0..<=8
        | 11
        | 12
        | 14..<=31
        | 127..<=159
        | 0x061c
        | 0x200b..<=0x200f
        | 0x2028..<=0x202e
        | 0x2066..<=0x2069
        | 0xfffd) {
        return []
      }
    }
    headings.push(local_headings(s))
  }
  // Prefer a distinguishing reviewer identifier. When the same review
  // is quoted under an author response, the parent line is the clue.
  for by_detail in [true, false] {
    let names = FixedArray::makei(headings.length(), i => {
      let (parent, detail) = headings[i]
      if (by_detail && detail != "") || parent == "" {
        detail
      } else {
        parent
      }
    })
    let mut seen = ""
    for i in 1..<names.length() {
      let key = heading_key(names[i])
      if key == "" {
        continue
      }
      if seen != "" && seen != key {
        return names
      }
      seen = key
    }
  }
  []
}
