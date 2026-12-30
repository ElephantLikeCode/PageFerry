///|
fn as_code(s : String?) -> Int32 {
  match s {
    None => 0
    Some(marker) => marker[1].to_int()
  }
}

///|
/// The view receives lengths and optional A-Z codes, never HTML.
#export_name("repeatedPassages")
pub fn repeated_passages(fields : FixedArray[String]) -> FixedArray[Int32] {
  let n = fields.length()
  if n < 9 || n > 39 || n % 3 != 0 {
    return []
  }
  let take = fn(i : Int32) -> @reading.Neighbourhood {
    { before: fields[i], selected: fields[i + 1], after: fields[i + 2], }
  }
  let choices = Array::makei(n / 3 - 1, i => take((i + 1) * 3))
  guard @reading.repeated_passages(take(0), choices) is Some(hits) else {
    return []
  }
  let data = FixedArray::make(1 + hits.alternatives.length() * 4, 0)
  data[0] = as_code(hits.marker)
  for i, h in hits.alternatives {
    data[1 + 4 * i] = h.index
    data[2 + 4 * i] = h.before
    data[3 + 4 * i] = h.after
    data[4 + 4 * i] = as_code(h.marker)
  }
  data
}
