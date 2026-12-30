///|
/// A two-element response describes the two full selections. A third
/// element is the exact prefix lost by the supplied shorter alternative.
#export_name("compoundReadings")
pub fn compound_readings(
  old : String,
  revised : String,
  short : String,
) -> FixedArray[String] {
  guard @reading.compound_line(old, revised) is Some(candidate) else {
    return []
  }
  let (a, b) = candidate.display()
  if candidate.selects_tail(short) {
    [a, b, candidate.head]
  } else {
    [a, b]
  }
}
