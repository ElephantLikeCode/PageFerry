///|
/// Each line contains five integers in reading order.
/// The first three are positive tokens interned jointly for both editions:
/// section number, exact displayed heading (including the number), chapter.
/// The fourth is a physical page, starting at one. The fifth is a positive
/// printed destination in the contents and zero on a body heading.
/// The caller must *always* verify the actual title and quotation strings.
priv struct Title {
  section : Int32
  name : Int32
  chapter : Int32
  row : Int32
  toc : Int32
  shift : Int32
}

///|
priv struct Directory {
  count : Int32
  by_section : Map[Int32, Title]
  ordered : Array[Title]
}

///|
/// A repeated section number in either the contents or the body is unusable,
/// even if only one occurrence has matching typography.
fn remember(seen : Map[Int32, Int32], number : Int32, row : Int32) -> Unit {
  if seen.contains(number) {
    seen[number] = -1
  } else {
    seen[number] = row
  }
}

///|
fn directory(tape : FixedArray[Int32]) -> Directory? {
  guard tape.length() % 5 == 0 && tape.length() <= 20000 else { return None }
  let index : Map[Int32, Int32] = Map([])
  let body : Map[Int32, Int32] = Map([])
  let n = tape.length() / 5
  let mut previous = 0
  let mut entries = 0
  for i in 0..<n {
    let at = i * 5
    let number = tape[at]
    let page = tape[at + 3]
    let jump = tape[at + 4]
    if number < 1 ||
      tape[at + 1] < 1 ||
      tape[at + 2] < 1 ||
      page < previous ||
      page > 4096 ||
      page < 1 ||
      jump < 0 ||
      jump > 4096 {
      return None
    }
    previous = page
    if jump > 0 {
      entries += 1
      remember(index, number, i)
    } else {
      remember(body, number, i)
    }
  }
  if entries < 10 {
    return None
  }
  let offsets : Map[Int32, Int32] = Map([])
  let pairs : Array[Title] = []
  let mut winning = -1
  let mut votes = 0
  for i in 0..<n {
    let at = i * 5
    let number = tape[at]
    guard body.get(number) == Some(i) else { continue }
    guard index.get(number) is Some(t) && t >= 0 else { continue }
    let entry = t * 5
    let shift = tape[at + 3] - tape[entry + 4]
    if tape[entry + 1] != tape[at + 1] ||
      tape[entry + 2] != tape[at + 2] ||
      tape[entry + 3] >= tape[at + 3] ||
      shift < 0 ||
      shift > 256 {
      continue
    }
    let hits = offsets.get(shift).unwrap_or(0) + 1
    offsets[shift] = hits
    if hits > votes {
      votes = hits
      winning = shift
    }
    pairs.push({
      section: number,
      name: tape[at + 1],
      chapter: tape[at + 2],
      row: i,
      toc: t,
      shift,
    })
  }
  if votes < 10 || votes * 4 < entries * 3 {
    return None
  }
  let by_section : Map[Int32, Title] = Map([])
  let ordered : Array[Title] = []
  let mut last = -1
  for item in pairs {
    if item.toc <= last {
      return None
    }
    last = item.toc
    if item.shift != winning {
      continue
    }
    ordered.push(item)
    by_section[item.section] = item
  }
  Some({ count: entries, by_section, ordered, })
}

///|
/// A positive value at source row i points to target row value - 1.
/// Zero means abstain. A nearby shared heading in the same chapter must
/// corroborate the entry. No component of this procedure selects a PDF mark.
#export_name("pairedTitleLines")
pub fn pair_editions(
  a : FixedArray[Int32],
  b : FixedArray[Int32],
) -> FixedArray[Int32] {
  if a.length() % 5 != 0 || a.length() > 20000 {
    return []
  }
  let out = FixedArray::make(a.length() / 5, 0)
  guard directory(a) is Some(old) else { return out }
  guard directory(b) is Some(fresh) else { return out }
  let mut previous = -1
  let blocks : Map[Int32, Bool] = Map([])
  let linked : Array[(Title, Title)] = []
  for left in old.ordered {
    guard fresh.by_section.get(left.section) is Some(right) else { continue }
    if left.name != right.name || left.chapter != right.chapter {
      continue
    }
    if right.row <= previous {
      return out
    }
    previous = right.row
    linked.push((left, right))
    blocks[left.chapter] = true
  }
  let n = linked.length()
  if n < 10 ||
    blocks.length() < 2 ||
    n * 5 < old.count * 3 ||
    n * 5 < fresh.count * 3 {
    return out
  }
  for i in 1..<n {
    let (l, r) = linked[i - 1]
    let (u, v) = linked[i]
    if l.chapter == u.chapter &&
      u.toc - l.toc <= 3 &&
      v.toc - r.toc <= 3 &&
      u.row - l.row <= 4 &&
      v.row - r.row <= 4 {
      out[l.row] = r.row + 1
      out[u.row] = v.row + 1
    }
  }
  out
}
