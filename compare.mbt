///|
/// Readable edit runs. A replacement has a non-empty segment on both sides.
/// Values remain ordinary text, so HTML-looking annotations need no special
/// treatment inside the engine. Renderers must escape the segments.
#derive(ToJson, Eq)
pub(all) struct Edit {
  same : Bool
  before : String
  after : String
}

///|
#derive(ToJson)
pub(all) struct Comparison {
  parts : Array[Edit]
  cues : Array[String]
  truncated : Bool
}

///|
fn contains_any(s : String, needles : Array[String]) -> Bool {
  let lower = s.to_lower()
  for value in needles {
    if lower[:].find(value[:]) is Some(_) {
      return true
    }
  }
  false
}

///|
fn mentions_amount(s : String) -> Bool {
  for c in s {
    let k = c.to_int()
    if (k >= 48 && k <= 57) || (k >= 65296 && k <= 65305) {
      return true
    }
  }
  contains_any(s, [
    "零", "一", "二", "两", "三", "四", "五", "六", "七", "八", "九",
    "十", "百", "千", "万", "%", "‰", "￥", "$", "€",
  ])
}

///|
fn cue_parts(
  parts : Array[Edit],
  source : String,
  target : String,
) -> Array[String] {
  let mut amount = false
  let mut rule = false
  let mut units = false
  let mut changes = 0
  for span in parts {
    if span.same {
      continue
    }
    changes += 1
    let words = span.before + " " + span.after
    if mentions_amount(words) {
      amount = true
    }
    if contains_any(words, [
        "不", "无", "勿", "禁", "免", "仅", "未", "否", "除", "必", "须",
        "应", "可", "限", "许", "需", "not", "never", "must", "may", "only",
        "shall", "exclude", "permit", "禁止", "允许", "至少", "至多", "以上",
        "以下", "≥", "≤", ">", "<",
      ]) {
      rule = true
    }
    if contains_any(words, [
        "元", "时", "日", "天", "秒", "周", "月", "年", "分", "千", "克",
        "升", "米", "斤", "吨", "kg", "ml", "day", "week", "hour", "year", "month",
        "minute", "second",
      ]) {
      units = true
    }
  }
  let out = []
  if changes == 0 {
    return out
  }
  let tokens = [
    "not ", "never ", "must ", "only ", "shall ", "exclud", "prohibit", "required",
    "at most", "at least", "不得", "无需", "至少", "至多", "以上", "以下",
    "不允许", "不含", "仅限", "最多", "最少",
  ]
  let l = source.to_lower()
  let r = target.to_lower()
  for token in tokens {
    if (l[:].find(token[:]) is Some(_)) != (r[:].find(token[:]) is Some(_)) {
      rule = true
    }
  }
  if rule {
    out.push("condition")
  }
  if amount {
    if contains_any(source + target, [
        "天", "日", "时", "秒", "周", "月", "年", "day", "week", "hour", "year",
        "month",
      ]) {
      out.push("time")
    } else {
      out.push("amount")
    }
  }
  if units && !out.contains("time") {
    out.push("unit")
  }
  out
}

///|
/// Keep Latin words and numeric values intact in a human-facing diff.
/// A character alignment between "includes" and "excludes" otherwise
/// displays only "in" and "ex". Every token is an unaltered source slice.
fn word_kind(c : Char) -> Int32 {
  let k = c.to_int()
  if (k >= 65 && k <= 90) ||
    (k >= 97 && k <= 122) ||
    (k >= 192 && k <= 687 && k != 215 && k != 247) ||
    (k >= 0x1e00 && k <= 0x1eff) ||
    (k >= 0xfb00 && k <= 0xfb06) {
    1
  } else if (k >= 48 && k <= 57) || (k >= 65296 && k <= 65305) {
    2
  } else {
    0
  }
}

///|
fn reading_units(text : String) -> Array[String] {
  let chars = text.to_array()
  let units : Array[String] = []
  let mut i = 0
  let n = chars.length()
  while i < n {
    let start = i
    let kind = word_kind(chars[i])
    i += 1
    while kind > 0 && i < n {
      let k = chars[i].to_int()
      if word_kind(chars[i]) == kind || (kind == 1 && k >= 768 && k <= 879) {
        i += 1
      } else if i + 1 < n &&
        word_kind(chars[i + 1]) == kind &&
        (
          (kind == 1 && (k == 39 || k == 8217)) ||
          (kind == 2 && (k == 46 || k == 44))
        ) {
        i += 2
      } else {
        break
      }
    }
    units.push(String::from_array(chars[start:i]))
  }
  units
}

///|
fn units_between(list : Array[String], i : Int32, j : Int32) -> String {
  if i >= j {
    ""
  } else {
    list[i:j].join("")
  }
}

///|
/// Use whole reading units and never split a Unicode scalar. Keep the
/// memory bound independent of the file size. Very long substitutions have
/// their common ends trimmed before fallback, never an invented alignment.
pub fn compare_text(before : String, after : String) -> Comparison {
  if before == after {
    return {
      parts: [{ same: true, before, after, }],
      cues: [],
      truncated: false,
    }
  }
  let x = reading_units(before)
  let y = reading_units(after)
  let mut head = 0
  let mut tail = 0
  let nx = x.length()
  let ny = y.length()
  while head < nx && head < ny && x[head] == y[head] {
    head += 1
  }
  while tail < nx - head &&
        tail < ny - head &&
        x[nx - tail - 1] == y[ny - tail - 1] {
    tail += 1
  }
  let m = nx - tail - head
  let n = ny - tail - head
  let out : Array[Edit] = []
  if head > 0 {
    let keep = units_between(x, 0, head)
    out.push({ same: true, before: keep, after: keep, })
  }
  let big = m > 2400 ||
    n > 2400 ||
    m * n > 300000 ||
    ((before.length() > 24000 || after.length() > 24000) && m + n > 240)
  if big || m == 0 || n == 0 {
    out.push({
      same: false,
      before: units_between(x, head, nx - tail),
      after: units_between(y, head, ny - tail),
    })
  } else {
    let pitch = n + 1
    let dp = Array::make((m + 1) * pitch, 0)
    for i = m - 1; i >= 0; i = i - 1 {
      for j = n - 1; j >= 0; j = j - 1 {
        let k = i * pitch + j
        dp[k] = if x[head + i] == y[head + j] {
          1 + dp[k + pitch + 1]
        } else {
          dp[k + pitch].max(dp[k + 1])
        }
      }
    }
    let mut i = 0
    let mut j = 0
    while i < m || j < n {
      let start = i
      let origin = j
      let same = i < m && j < n && x[head + i] == y[head + j]
      while i < m || j < n {
        let eq = i < m && j < n && x[head + i] == y[head + j]
        if eq != same {
          break
        }
        if eq {
          i += 1
          j += 1
        } else if i < m &&
          (j == n || dp[(i + 1) * pitch + j] >= dp[i * pitch + j + 1]) {
          i += 1
        } else {
          j += 1
        }
      }
      out.push({
        same,
        before: units_between(x, head + start, head + i),
        after: units_between(y, head + origin, head + j),
      })
    }
  }
  if tail > 0 {
    let keep = units_between(x, nx - tail, nx)
    out.push({ same: true, before: keep, after: keep, })
  }
  let compact = coalesce_replacements(out)
  { parts: compact, cues: cue_parts(compact, before, after), truncated: big, }
}

///|
/// A single moved character often joins a CJK replacement. For example,
/// aligning 需要 with 无需 leaves 需 highlighted on neither side, while the
/// other two characters appear on different sides of it. Keep such a
/// replacement legible without changing either of the underlying strings.
fn coalesce_replacements(parts : Array[Edit]) -> Array[Edit] {
  let out : Array[Edit] = []
  let mut i = 0
  while i < parts.length() {
    let a = parts[i]
    if !a.same && i + 2 < parts.length() {
      let mid = parts[i + 1]
      let b = parts[i + 2]
      if mid.same &&
        mid.before.length() == 1 &&
        !b.same &&
        ((a.before == "" && b.after == "") || (a.after == "" && b.before == "")) &&
        a.before.length() +
        a.after.length() +
        b.before.length() +
        b.after.length() <=
        6 {
        let c = mid.before[0].to_int()
        if c >= 0x3400 && c <= 0x9fff {
          out.push({
            same: false,
            before: a.before + mid.before + b.before,
            after: a.after + mid.after + b.after,
          })
          i += 3
          continue
        }
      }
    }
    out.push(a)
    i += 1
  }
  out
}
