///|
#export_name("numberCover")
pub fn cover(s : String, start : Int32, end : Int32) -> FixedArray[Int32] {
  match @citation.number_cover(s, start, end) {
    Some(t) => [t.start, t.end]
    None => []
  }
}

///|
#export_name("numberChange")
pub fn number_change(a : String, b : String) -> String {
  @citation.number_caption(a, b)
}

///|
#export_name("literal")
pub fn literal(s : String) -> String {
  @citation.literal(s)
}

///|
#export_name("passage")
pub fn passage(raw : String, left : String, right : String) -> String {
  @citation.passage(raw, left, right)
}

///|
#export_name("explanation")
pub fn explain(reason : String, original : Bool, witnessed : Bool) -> String {
  match @citation.evidence(reason, original, witnessed) {
    Some(value) => value.message()
    None => ""
  }
}

///|
/// Explicit input contract. Do not serialize the reader project or its
/// annotation objects. Only short, already displayed strings are needed.
#derive(FromJson)
priv struct Row {
  action : String
  by_rule : Bool
  source : @citation.Excerpt
  target : @citation.Excerpt?
  visual : Bool
  original : Bool
  reason : String
  changed : Array[String]
  witness : Array[String]
}

///|
fn entry(r : Row) -> @citation.Entry {
  let state : @citation.Decision = match r.action {
    "skip" => Skipped
    "keep" if r.by_rule => Automatic
    "keep" => Kept
    _ => Pending
  }
  let original = r.original && r.target is Some(_) && state != Skipped
  let proof = @citation.evidence(r.reason, original, r.witness.length() == 2)
  let pair = if original && r.changed.length() == 2 {
    Some((r.changed[0], r.changed[1]))
  } else if proof is Some(_) && r.witness.length() == 2 {
    Some((r.witness[0], r.witness[1]))
  } else {
    None
  }
  {
    decision: state,
    source: r.source,
    target: r.target,
    visual: r.visual,
    proof,
    headings: pair,
  }
}

///|
#export_name("concordance")
pub fn report(data : String) -> String {
  let rows : Array[Row] = @json.from_json(@json.parse(data)) catch {
    _ => return ""
  }
  @citation.concordance(rows.map(entry))
}
