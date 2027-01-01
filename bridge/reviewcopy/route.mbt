///|
#export_name("reviewDestination")
pub fn destination(
  previous : Int32,
  first : Int32,
  second : Int32,
  source : String,
  a : String,
  b : String,
) -> Int32 {
  match @copy.route(previous, first, second, source, a, b) {
    OfferOriginal(k) => k + 1
    Unclear => 0
  }
}
