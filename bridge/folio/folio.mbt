///|
/// Keep the reader's PDF objects on the JavaScript side. Opaque handles
/// carry only the data needed for a single text or page-level check.
#export_name("pageSeries")
pub fn series(start : Int32, trailing : Bool) -> @citation.PageSeries {
  @citation.PageSeries::new(start, if trailing { Trailing } else { Leading })
}

///|
#export_name("expectsLabel")
pub fn expects(
  s : @citation.PageSeries,
  index : Int32,
  label : String,
  units : Int32,
  lines : FixedArray[Int32],
) -> Bool {
  s.expects(index, label, units, lines)
}

///|
#export_name("appendLeaf")
pub fn append(
  s : @citation.PageSeries,
  index : Int32,
  label : String,
  lines : FixedArray[Int32],
  g : FixedArray[Double],
  view : FixedArray[Double],
  unit : Double,
) -> Bool {
  s.append(index, label, lines, g, view, unit)
}

///|
#export_name("firstLabel")
pub fn first(s : @citation.PageSeries) -> Int32 {
  s.base().unwrap_or(0)
}

///|
#export_name("passageIndex")
pub fn make_index(pages : FixedArray[String]) -> @citation.PassageIndex {
  @citation.PassageIndex::new(pages)
}

///|
#export_name("uniquePassage")
pub fn unique(index : @citation.PassageIndex, key : String) -> Bool {
  index.classify(key) == Unique
}

///|
#export_name("pairedPassage")
pub fn paired_passage(
  quote : String,
  other : String,
  start : String,
  finish : String,
  before : String,
  after : String,
) -> Bool {
  @citation.paired_passage(quote, other, start, finish, before, after)
}

///|
#export_name("movedPage")
pub fn moved(a : String, b : String) -> Bool {
  let left : @citation.MovedPage = @json.from_json(@json.parse(a)) catch {
    _ => return false
  }
  let right : @citation.MovedPage = @json.from_json(@json.parse(b)) catch {
    _ => return false
  }
  @citation.moved_page(left, right)
}

///|
#export_name("headingAlert")
pub fn heading(
  a : String,
  b : String,
  x : Int32,
  y : Int32,
  n : Int32,
  m : Int32,
) -> Bool {
  @citation.heading_alert(a, b, x, y, n, m)
}

///|
#export_name("editionChange")
pub fn changed(a : String, b : String) -> Bool {
  @citation.edition_change(a, b) is Some(_)
}

///|
#export_name("abstractSite")
pub fn site(
  stamp : String,
  lines : FixedArray[String],
  breaks : FixedArray[Int32],
  start : Int32,
  end : Int32,
) -> @citation.AbstractSite? {
  @citation.abstract_site(stamp, lines, breaks, start, end)
}

///|
#export_name("abstractStart")
pub fn offset(site : @citation.AbstractSite?) -> Int32 {
  match site {
    Some(s) => s.offset
    None => -1
  }
}

///|
#export_name("abstractProof")
pub fn proof(
  a : @citation.AbstractSite?,
  b : @citation.AbstractSite?,
  old_id : String,
  new_id : String,
  old_lead : String,
  new_lead : String,
) -> String {
  guard a is Some(x) else { return "" }
  guard b is Some(y) else { return "" }
  match @citation.verify_abstract(x, y, old_id, new_id, old_lead, new_lead) {
    Some(Publication) => "folio_publication"
    Some(Dateline) => "folio_dateline"
    None => ""
  }
}

///|
#export_name("printPlan")
pub fn plan(
  a : String,
  b : String,
  p : Int32,
  l : Int32,
  n : Int32,
  m : Int32,
  x : Int32,
  y : Int32,
  first : Int32,
  next : Int32,
  ligature : Bool,
) -> FixedArray[Int32] {
  match @citation.print_plan(a, b, p, l, n, m, x, y, first, next, ligature) {
    None => []
    Some(CompareType) => [0]
    Some(CompareRange(left, right)) => [left, right]
  }
}

///|
#export_name("ligatureEnding")
pub fn ending(s : String, start : Int32, end : Int32) -> Bool {
  @citation.ligature_ending(s, start, end)
}

///|
#export_name("sharedBoundary")
pub fn same_boundary(
  a : FixedArray[Double],
  x : Int32,
  y : Int32,
  b : FixedArray[Double],
  l : Int32,
  r : Int32,
  old : String,
  next : String,
) -> Bool {
  @citation.shared_boundary(a, x, y, b, l, r, old, next)
}

///|
#export_name("closeQuad")
pub fn close_quad(a : FixedArray[Double], b : FixedArray[Double]) -> Bool {
  @citation.close_quad(a, b)
}
