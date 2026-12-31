///|
#export_name("followingMeasure")
pub fn following_measure(a : String, b : String) -> FixedArray[String] {
  guard @measurement.following_measure(a, b) is Some(v) else { return [] }
  [v.before, v.after, v.previous, v.revised]
}
