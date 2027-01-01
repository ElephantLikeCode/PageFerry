///|
/// Remove a visible line gap immediately following a hyphen only
/// between two Latin letters. Keep the hyphen, all digits, comparators,
/// signs, and every other word boundary. The PDF adapter has already
/// collapsed ordinary layout whitespace and trimmed the outer edges.
fn transcription(s : String) -> String {
  let out = StringBuilder()
  let mut previous_letter = false
  let mut can_wrap = false
  let mut space = false
  for c in s {
    let latin = match c {
      'A'..<='Z' | 'a'..<='z' => true
      _ => false
    }
    if space && !latin {
      out.write_char(' ')
    }
    space = can_wrap && c == ' '
    if !space {
      out.write_char(c)
    }
    can_wrap = previous_letter && (c == '-' || c == '‐')
    previous_letter = latin
  }
  if space {
    out.write_char(' ')
  }
  out.to_string()
}

///|
/// The independent quote verifier still checks length, letter count,
/// duplicates, and matching reviewer numbers. Never substitute tokens.
pub fn same_gap(old : String, target : String) -> Bool {
  old.length() >= 12 &&
  old.length() <= 600 &&
  target.length() >= 12 &&
  target.length() <= 600 &&
  transcription(old) == transcription(target)
}

///|
/// Public-review headings occasionally follow a recommendations section.
/// A sibling may be ignored only if it precedes the requested section,
/// names another reviewer and is unambiguously a recommendations header.
/// Zero indicates no intervening section. Negative means unrecognised.
pub fn section_owner(
  reply : Bool,
  reviewer : Int32,
  previous_advice : Int32,
) -> Int32 {
  if reviewer < 1 ||
    reviewer > 99 ||
    previous_advice < 0 ||
    previous_advice > 99 ||
    previous_advice == reviewer ||
    (!reply && previous_advice != 0) {
    return 0
  }
  if reply {
    -reviewer
  } else {
    reviewer
  }
}

///|
/// Resolve the printed section within a single titled block. Only a
/// numbered heading can start it. Both ends of the quote must precede
/// the next heading. Any repeated/ambiguous title anywhere invalidates
/// the shortcut, including one after the selected passage.
pub fn local_owner(
  ids : FixedArray[Int32],
  lines : FixedArray[Int32],
  first : Int32,
  last : Int32,
) -> Int32 {
  if first < 0 ||
    last < first ||
    ids.length() == 0 ||
    ids.length() > 80 ||
    ids.length() != lines.length() {
    return 0
  }
  let seen : Map[Int32, Bool] = Map([])
  let mut previous = -1
  let mut owner = 0
  for i in 0..<ids.length() {
    let n = ids[i]
    let at = lines[i]
    if n <= 0 ||
      n > 99 ||
      seen.contains(n) ||
      at <= previous ||
      (at >= first && at <= last) {
      return 0
    }
    if at < first {
      owner = n
    }
    seen[n] = true
    previous = at
  }
  owner
}
