///|
/// Two literal copies can be the text of a review and a quotation of
/// that review. If the other copy preserves both long flanks and the
/// proposed one does not, retain the alternatives for the reader.
/// A longer match does not establish authorship.
pub fn Passage::competing_copy(
  source : Passage,
  chosen : Passage,
  other : Passage,
) -> Bool {
  let count = source.last - source.first
  if count < 16 ||
    count > 440 ||
    source.key() != chosen.key() ||
    source.key() != other.key() ||
    !same_type(source.window(0, 0), chosen.window(0, 0)) ||
    !same_type(source.window(0, 0), other.window(0, 0)) {
    return false
  }
  let n = 96
  if !source.clean_edges(n, n) ||
    !other.clean_edges(n, n) ||
    !clean_prose(source.page.words(source.first - n, source.first)) ||
    !clean_prose(source.page.words(source.last, source.last + n)) ||
    !same_type(source.window(n, n), other.window(n, n)) {
    return false
  }
  // A single line wrap is not a competing context. Check both
  // textual flanks, allowing the ordinary reading whitespace.
  let w = 64
  !chosen.clean_edges(w, w) ||
  (
    source.clean_edges(w, w) &&
    !same_type(source.window(w, w), chosen.window(w, w))
  )
}
