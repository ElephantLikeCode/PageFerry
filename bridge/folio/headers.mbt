///|
#export_name("headingStep")
pub fn heading_step(
  x : @citation.Passage?,
  y : @citation.Passage?,
  line : Int32,
  letters : Bool,
  numbers : Bool,
  checked : Bool,
) -> Int32 {
  guard x is Some(a) else { return 1 }
  guard y is Some(b) else { return 1 }
  let step = if checked {
    a.heading_verdict(b, line)
  } else {
    a.heading_step(b, line, letters, numbers)
  }
  match step {
    Stop => 0
    Conflict => 1
    NextLine => 2
    CompareStamps => 3
  }
}

///|
#export_name("secondaryHeading")
pub fn secondary(
  x : @citation.Passage?,
  y : @citation.Passage?,
  front : Bool,
) -> Int32 {
  guard x is Some(a) else { return -1 }
  guard y is Some(b) else { return -1 }
  a.secondary_heading(b, front).unwrap_or(-1)
}

///|
#export_name("uniqueFrame")
pub fn unique_frame(
  x : @citation.Passage?,
  y : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
) -> Bool {
  guard x is Some(a) else { return false }
  guard y is Some(b) else { return false }
  a.unique_frame(b, old, next)
}
