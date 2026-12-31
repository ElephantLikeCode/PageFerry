///|
#export_name("figureBreak")
pub fn figure_break(
  first_page : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  next_page : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32 {
  guard first_page is Some(a) else { return 0 }
  guard next_page is Some(b) else { return 0 }
  a.figure_break(first, last, b, start, end, g, h).unwrap_or(0)
}

///|
#export_name("figureCompound")
pub fn figure_compound(
  first_page : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  next_page : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32 {
  guard first_page is Some(a) else { return 0 }
  guard next_page is Some(b) else { return 0 }
  a.figure_compound(first, last, b, start, end, g, h).unwrap_or(0)
}

///|
#export_name("figurePassage")
pub fn figure_passage(
  first_page : @citation.ReflowPage?,
  first : Int32,
  last : Int32,
  next_page : @citation.ReflowPage?,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> Int32 {
  guard first_page is Some(a) else { return 0 }
  guard next_page is Some(b) else { return 0 }
  a.figure_passage(first, last, b, start, end, g, h).unwrap_or(0)
}
