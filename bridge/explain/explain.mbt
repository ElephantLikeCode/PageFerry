///|
/// Return the first short illustration of each operation. The reader
/// displays these together only if it has both and a complete quotation.
#export_name("explainMixed")
pub fn explain_mixed(old : String, revised : String) -> FixedArray[String] {
  let mut kept = ""
  let mut joined = ""
  for h in @reading.explain_compounds(old, revised) {
    if h.left.length() + h.right.length() > 25 {
      continue
    }
    if h.retain && kept.is_empty() {
      let raw = if h.in_earlier { old } else { revised }
      kept = h.left + raw[h.offset:h.offset + 1].to_owned() + h.right
    } else if !h.retain && joined.is_empty() {
      joined = h.left + h.right
    }
  }
  if kept.is_empty() || joined.is_empty() {
    []
  } else {
    [kept, joined]
  }
}
