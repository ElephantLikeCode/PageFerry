///|
/// Invisible direction overrides and line separators should not let
/// quoted PDF text rearrange nearby labels or terminate a literal block.
fn blank(c : Char) -> Bool {
  let u = c.to_int()
  c.is_whitespace() ||
  u <= 31 ||
  (u >= 127 && u <= 159) ||
  u == 0x061C ||
  u == 0x200B ||
  u == 0x200E ||
  u == 0x200F ||
  (u >= 0x202A && u <= 0x202E) ||
  (u >= 0x2066 && u <= 0x2069) ||
  u == 0xFEFF
}

///|
/// A single line, bounded in Unicode scalar values, without markup
/// escaping. The Markdown formatter adds literal indentation separately.
pub fn literal(s : String) -> String {
  let text = StringBuilder()
  let mut space = false
  let mut n = 0
  for c in s {
    if blank(c) {
      space = n > 0
      continue
    }
    if n == 640 {
      text.write_char('…')
      break
    }
    if space {
      text.write_char(' ')
      n += 1
      space = false
    }
    if n == 640 {
      text.write_char('…')
      break
    }
    text.write_char(c)
    n += 1
  }
  text.to_string()
}

///|
/// Preserve up to 130 Unicode scalars on the side touching the selection.
/// Never cut between the units of a surrogate pair. Stop after one extra
/// scalar even if the supplied context is a very long unbroken line.
fn context_edge(s : String, left : Bool) -> String {
  let mut n = 0
  let chars = if left { s.rev_iter() } else { s.iter() }
  for c in chars.take(130) {
    n += c.utf16_len()
  }
  if n == s.length() {
    s
  } else if left {
    "…" + s[s.length() - n:].to_owned()
  } else {
    s[:n].to_owned() + "…"
  }
}

///|
/// Brackets distinguish a framed selection from a bare quote. Preserve
/// spaces immediately outside the selection. Call literal for a bare quote.
pub fn passage(raw : String, left : String, right : String) -> String {
  if raw == "" {
    return ""
  }
  literal(
    context_edge(left, true) + "〔" + raw + "〕" + context_edge(right, false),
  )
}

///|
/// Plain text only. Never interpret a changed identifier as a magnitude,
/// a correction or a unit conversion.
pub fn number_caption(a : String, b : String) -> String {
  match number_edit(a, b) {
    None => ""
    Some(change) => change.before.text + " → " + change.after.text
  }
}
