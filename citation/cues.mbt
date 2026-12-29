///|
/// A local, literal change worthy of a second look. These categories do
/// not describe the truth of either statement or imply a unit conversion.
#derive(Eq, Debug, ToJson)
pub(all) enum Cue {
  Negation
  Comparator
  UnitSymbol
  Requirement
}

///|
/// A single changed expression and half-open UTF-16 positions in the
/// supplied excerpts. An empty expression represents an insertion point.
#derive(Eq, Debug, ToJson)
pub(all) struct CueFragment {
  first : Int32
  last : Int32
  text : String
}

///|
#derive(Eq, Debug, ToJson)
pub(all) struct CueEdit {
  kind : Cue
  before : CueFragment
  after : CueFragment
}

///|
priv struct Atom {
  lo : Int32
  hi : Int32
  value : String
}

///|
fn latin_unit(c : Char) -> Bool {
  c.to_int() is (65..<=90 | 97..<=122 | 0xb5 | 0x3bc | 0x00b0 | 0x00b2 | 0x00b3)
}

///|
fn cue_space(c : Char) -> Bool {
  c.to_int() is (9 | 10 | 13 | 32 | 0xa0 | 0x2009 | 0x202f | 0x3000)
}

///|
/// Keep brackets in the sequence. Moving a word from the quotation to
/// the prose around it is not the same operation as adding a negation.
fn atoms(s : String) -> Array[Atom]? {
  if s.length() == 0 || s.length() > 850 || s.has_suffix("…") {
    return None
  }
  let out = []
  let mut at = 0
  while at < s.length() {
    guard s.get_char(at) is Some(c) else { return None }
    let lo = at
    at += if c.to_int() > 0xffff { 2 } else { 1 }
    if cue_space(c) {
      continue
    }
    if c.to_int()
      is (0..<=31
      | 127..<=159
      | 0x200b..<=0x200f
      | 0x202a..<=0x202e
      | 0x2066..<=0x2069
      | 0xfffd) {
      return None
    }
    if latin_unit(c) || c == '_' {
      while at < s.length() {
        guard s.get_char(at) is Some(v) else { return None }
        if !latin_unit(v) && v != '_' {
          break
        }
        at += 1
      }
    } else if decimal(c) {
      while at < s.length() {
        guard s.get_char(at) is Some(v) else { return None }
        if !decimal(v) {
          break
        }
        at += if v.to_int() > 0xffff { 2 } else { 1 }
      }
    } else if (c == '<' || c == '>' || c == '!') &&
      at < s.length() &&
      s[at].to_int() == 61 {
      at += 1
    }
    if out.length() >= 420 {
      return None
    }
    out.push({ lo, hi: at, value: s[lo:at].to_owned(), })
  }
  if out.is_empty() {
    None
  } else {
    Some(out)
  }
}

///|
fn part_of_cue(
  s : String,
  t : Array[Atom],
  start : Int32,
  end : Int32,
) -> CueFragment {
  let first = if start < t.length() { t[start].lo } else { s.length() }
  let last = if end > start { t[end - 1].hi } else { first }
  { first, last, text: s[first:last].to_owned(), }
}

///|
fn comparator(s : String) -> String? {
  match s {
    "<" | "＜" => Some("lt")
    ">" | "＞" => Some("gt")
    "<=" | "≤" | "⩽" => Some("le")
    ">=" | "≥" | "⩾" => Some("ge")
    "=" | "＝" => Some("eq")
    "!=" | "≠" => Some("ne")
    _ => None
  }
}

///|
/// Case is significant. Deliberately small vocabulary, restricted to
/// symbols seen after a number. No inference about dimensional equality.
fn unit_symbol(s : String) -> Bool {
  match s {
    "mg"
    | "g"
    | "kg"
    | "µg"
    | "μg"
    | "ng"
    | "t"
    | "mm"
    | "cm"
    | "m"
    | "km"
    | "µm"
    | "μm"
    | "nm"
    | "m²"
    | "m³"
    | "s"
    | "ms"
    | "ns"
    | "µs"
    | "μs"
    | "min"
    | "h"
    | "L"
    | "mL"
    | "ml"
    | "µL"
    | "μL"
    | "Hz"
    | "kHz"
    | "MHz"
    | "GHz"
    | "mW"
    | "W"
    | "kW"
    | "MW"
    | "mV"
    | "V"
    | "kV"
    | "dB"
    | "Pa"
    | "kPa"
    | "MPa"
    | "J"
    | "kJ"
    | "K"
    | "°C"
    | "°F"
    | "℃"
    | "B"
    | "kB"
    | "KB"
    | "MB"
    | "GB"
    | "KiB"
    | "MiB"
    | "GiB"
    | "Mb"
    | "Gb"
    | "%"
    | "％"
    | "‰"
    | "毫秒"
    | "秒"
    | "分钟"
    | "小时"
    | "毫克"
    | "克"
    | "千克"
    | "公斤"
    | "纳米"
    | "毫米"
    | "厘米"
    | "米"
    | "千米"
    | "公里"
    | "毫升"
    | "升" => true
    _ => false
  }
}

///|
fn negation(s : String) -> Bool {
  match s {
    "not"
    | "no"
    | "never"
    | "without"
    | "neither"
    | "cannot"
    | "no longer"
    | "不"
    | "未"
    | "没"
    | "没有"
    | "并不"
    | "并未"
    | "未能"
    | "无"
    | "从未" => true
    _ => false
  }
}

///|
fn modality(s : String) -> Bool {
  match s {
    "may"
    | "must"
    | "can"
    | "should"
    | "shall"
    | "might"
    | "必须"
    | "应当"
    | "可以"
    | "允许"
    | "应"
    | "可能"
    | "须"
    | "可" => true
    _ => false
  }
}

///|
fn prev_atom(t : Array[Atom], start : Int32) -> String {
  let mut i = start - 1
  while i >= 0 {
    let s = t[i].value
    if s != "〔" && s != "〕" {
      return s
    }
    i -= 1
  }
  ""
}

///|
fn next_atom(t : Array[Atom], end : Int32) -> String {
  let mut i = end
  while i < t.length() {
    let s = t[i].value
    if s != "〔" && s != "〕" {
      return s
    }
    i += 1
  }
  ""
}

///|
fn numeric_atom(s : String) -> Bool {
  s.length() > 0 && s.get_char(0) is Some(ch) && decimal(ch)
}

///|
fn joins_name(s : String, needle : CueFragment) -> Bool {
  if needle.text == "" {
    return false
  }
  fn adjacent(i : Int32) -> Bool {
    if i < 0 || i >= s.length() {
      return false
    }
    s[i].to_int()
    is (45 | 95 | 0x2010 | 0x2011 | 0x0300..<=0x036f | 0xc0..<=0x02ff)
  }
  adjacent(needle.first - 1) || adjacent(needle.last)
}

///|
fn consider_cue(
  left : String,
  right : String,
  x : Array[Atom],
  y : Array[Atom],
  start : Int32,
  l : Int32,
  r : Int32,
) -> CueEdit? {
  let before = part_of_cue(left, x, start, l)
  let after = part_of_cue(right, y, start, r)
  let old = before.text
  let new = after.text
  if old == new || old.length() > 18 || new.length() > 18 {
    return None
  }
  let prefix = prev_atom(x, start)
  let suffix = next_atom(y, r)
  if comparator(old) is Some(u) && comparator(new) is Some(v) {
    if u == v || (!numeric_atom(prefix) && !numeric_atom(suffix)) {
      return None
    }
    return Some({ kind: Comparator, before, after, })
  }
  if unit_symbol(old) && unit_symbol(new) && numeric_atom(prefix) {
    if old.replace_all(old="μ", new="µ") ==
      new.replace_all(old="μ", new="µ") ||
      (old == "%" && new == "％") ||
      (old == "％" && new == "%") ||
      (old == "°C" && new == "℃") ||
      (new == "°C" && old == "℃") {
      return None
    }
    return Some({ kind: UnitSymbol, before, after, })
  }
  if joins_name(left, before) || joins_name(right, after) {
    return None
  }
  let u = old.to_lower()
  let v = new.to_lower()
  if u == v || (prefix == "" && suffix == "") {
    return None
  }
  if modality(u) && modality(v) {
    return Some({ kind: Requirement, before, after, })
  }
  let addition = (u == "" && negation(v)) || (v == "" && negation(u))
  let opposite = (u == "with" && v == "without") ||
    (v == "with" && u == "without") ||
    (u == "can" && v == "cannot") ||
    (u == "cannot" && v == "can") ||
    (u == "有" && v == "无") ||
    (u == "无" && v == "有")
  if !addition && !opposite {
    return None
  }
  if suffix == "" ||
    suffix.to_lower() is ("only" | "just" | "merely" | "longer") ||
    suffix is ("." | "。" | "论" | "仅" | "但" | "来" | "必" | "知") ||
    ((u == "no" || v == "no") && numeric_atom(suffix)) {
    return None
  }
  Some({ kind: Negation, before, after, })
}

///|
/// Find at most one bounded edit, with identical surrounding tokens.
/// Differences elsewhere, including changes to the selection brackets,
/// leave the reader with a plain textual comparison. Not a classifier
/// of meaning and never permission to carry over an annotation.
pub fn cue_edit(a : String, b : String) -> CueEdit? {
  if a == b {
    return None
  }
  guard atoms(a) is Some(x) else { return None }
  guard atoms(b) is Some(y) else { return None }
  let mut i = 0
  let mut j = x.length()
  let mut k = y.length()
  while i < j && i < k && x[i].value == y[i].value {
    i += 1
  }
  if i == j && i == k {
    return None
  }
  while j > i && k > i && x[j - 1].value == y[k - 1].value {
    j -= 1
    k -= 1
  }
  if j - i > 4 || k - i > 4 {
    return None
  }
  // A common final Han character can be part of two different units,
  // e.g. 10 厘米 vs 10 毫米, or of one unit and its prefix.
  if numeric_atom(prev_atom(x, i)) &&
    j < x.length() &&
    k < y.length() &&
    x[j].value.get_char(0) is Some(chr) &&
    han(chr) {
    let old = part_of_cue(a, x, i, j + 1).text
    let new = part_of_cue(b, y, i, k + 1).text
    if unit_symbol(old) && unit_symbol(new) {
      return consider_cue(a, b, x, y, i, j + 1, k + 1)
    }
  }
  consider_cue(a, b, x, y, i, j, k)
}

///|
/// A short literal caption for the review UI and Markdown exports.
pub fn cue_caption(a : String, b : String) -> String {
  guard cue_edit(a, b) is Some(edit) else { return "" }
  let label = match edit.kind {
    Negation => "否定词有变"
    Comparator => "比较符有变"
    UnitSymbol => "单位有变"
    Requirement => "要求用词有变"
  }
  let old = edit.before.text
  let new = edit.after.text
  let change = if old == "" {
    "新增 " + new
  } else if new == "" {
    "删除 " + old
  } else {
    old + " → " + new
  }
  label + "　" + change
}
