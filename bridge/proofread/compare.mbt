///|
#export_name("compareCut")
pub fn compare_cut(
  al : String,
  mid : String,
  ar : String,
  bl : String,
  new_mid : String,
  br : String,
) -> FixedArray[String] {
  let result = @reading.compare({ before: al, selected: mid, after: ar, }, {
    before: bl,
    selected: new_mid,
    after: br,
  })
  let label = match result.reading {
    Matching => "same"
    Earlier => "before"
    Later => "after"
    Both => "both"
    Selection => "selection"
    Incomplete => "short"
    Uncertain => "unclear"
  }
  let (u, v) = result.left.unwrap_or(("", ""))
  let (x, y) = result.right.unwrap_or(("", ""))
  [label, u, v, x, y]
}
