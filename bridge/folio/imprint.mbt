///|
#export_name("completeImprint")
pub fn complete_imprint(
  left : @citation.Passage?,
  right : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
  n : Int32,
  m : Int32,
  front_a : Int32,
  back_a : Int32,
  front_b : Int32,
  back_b : Int32,
  a : FixedArray[Double],
  b : FixedArray[Double],
) -> Bool {
  guard left is Some(x) else { return false }
  guard right is Some(y) else { return false }
  x.complete_imprint(y, old, next, n, m, front_a, back_a, front_b, back_b, a, b)
}

///|
#export_name("boundLeaf")
pub fn bound_leaf(
  left : @citation.Passage?,
  right : @citation.Passage?,
  old : @citation.PassageIndex,
  next : @citation.PassageIndex,
  n : Int32,
  m : Int32,
  front_a : Int32,
  back_a : Int32,
  front_b : Int32,
  back_b : Int32,
  a : FixedArray[Double],
  b : FixedArray[Double],
) -> Bool {
  guard left is Some(x) else { return false }
  guard right is Some(y) else { return false }
  x.bound_leaf(y, old, next, n, m, front_a, back_a, front_b, back_b, a, b)
}
