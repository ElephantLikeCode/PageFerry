///|
/// Exhaustion is distinct from a negative lookup. Neither is a witness.
#derive(Eq)
pub(all) enum Occurrence {
  Absent
  Unique
  Repeated
  Unverified
}

///|
/// A bounded exact-text search over a snapshot of the normalized pages.
/// Only short search keys and their classifications are memoized; offsets,
/// comments and filenames are unnecessary.
struct PassageIndex {
  pages : FixedArray[String]
  units : Int32
  cache : Map[String, Occurrence]
  mut remaining : Int32
}

///|
/// Debit one complete traversal per new key, even when an early duplicate
/// stops a scan. The default budget is independent of core alignment.
pub fn PassageIndex::new(
  pages : FixedArray[String],
  budget~ : Int32 = 54000000,
) -> PassageIndex {
  let mut n = 0
  let mut work = budget
  if pages.length() > 1700 {
    work = 0
  }
  for p in pages {
    if p.length() > work - n || work <= 0 {
      work = 0
      break
    }
    n += p.length()
  }
  let saved : FixedArray[String] = if work <= 0 { [] } else { pages.copy() }
  { pages: saved, units: n, cache: {}, remaining: work, }
}

///|
fn scan_occurrences(pages : FixedArray[String], key : String) -> Occurrence {
  let mut hit = false
  for page in pages {
    guard page.find(key[:]) is Some(first) else { continue }
    // A second occurrence may overlap the first one. Restart one UTF-16
    // unit later, not after the first match. Never search across sheets.
    if hit || page[first + 1:].find(key[:]) is Some(_) {
      return Repeated
    }
    hit = true
  }
  if hit {
    Unique
  } else {
    Absent
  }
}

///|
pub fn PassageIndex::classify(self : PassageIndex, key : String) -> Occurrence {
  if key.length() < 18 || key.length() > 1500 {
    return Unverified
  }
  if self.cache.get(key) is Some(found) {
    return found
  }
  if self.remaining <= 0 ||
    self.remaining < self.units ||
    self.cache.length() >= 384 {
    return Unverified
  }
  self.remaining -= self.units
  let value = scan_occurrences(self.pages, key)
  self.cache[key] = value
  value
}
