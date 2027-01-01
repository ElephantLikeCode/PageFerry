///|
/// A note can mention a quantity without marking the number itself.
/// Address consists of (occurrence in the source sentence, occurrence in
/// the note). The new occurrence must occupy the same ordinal and the same
/// side of the selection. Nothing here authorises writing a user's note.
#derive(Eq, Debug)
pub enum Citation {
  NoLink
  Ambiguous
  Compare(Int32, Int32)
}

///|
fn tokens(raw : String) -> Array[String] {
  let values : Array[String] = []
  if raw.length() == 0 || raw.length() > 1536 {
    return values
  }
  for part in raw.split("|") {
    if part.length() == 0 || part.length() > 64 || values.length() == 16 {
      return []
    }
    values.push(part.to_owned())
  }
  values
}

///|
fn occurs(values : Array[String], needle : String) -> Int32 {
  let mut count = 0
  for value in values {
    if value == needle {
      count += 1
    }
  }
  count
}

///|
/// Keys retain comparison operator, sign, unit case and decimal punctuation.
/// 5 mm must not match 15 mm, 5 ms, <5 mm, or the unqualified numeral 5.
/// 'sides' contains L, Q or R for values preceding, within or following
/// the selection. A permutation, a second modified reference or a surviving
/// value is not evidence that one particular mention needs replacement.
pub fn citation(
  note : String,
  old : String,
  fresh : String,
  sides : String,
  new_sides : String,
) -> Citation {
  let memo = tokens(note)
  let left = tokens(old)
  let right = tokens(fresh)
  let count = left.length()
  if memo.is_empty() || left.is_empty() || right.is_empty() {
    return NoLink
  }
  if count != right.length() || count != sides.length() || sides != new_sides {
    return Ambiguous
  }
  let mut change = -1
  for i in 0..<count {
    if sides[i] != 'L' && sides[i] != 'Q' && sides[i] != 'R' {
      return Ambiguous
    }
    if left[i] != right[i] {
      if change >= 0 {
        return Ambiguous
      }
      change = i
    }
  }
  if change < 0 {
    return NoLink
  }
  let a = left[change]
  let b = right[change]
  if occurs(memo, a) == 0 {
    return NoLink
  }
  if occurs(left, a) != 1 ||
    occurs(right, a) != 0 ||
    occurs(memo, a) != 1 ||
    occurs(memo, b) != 0 ||
    occurs(left, b) != 0 ||
    occurs(right, b) != 1 {
    return Ambiguous
  }
  for i, v in memo {
    if v == a {
      return Compare(change, i)
    }
  }
  NoLink
}
