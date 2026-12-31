///|
/// Evidence for a reader, never authorization for automatic transfer.
/// A receipt belongs to a single highlighted range. A bulk review can only
/// combine receipts for the same pair of records and unchanged sentences.
#derive(Eq, Debug, ToJson)
pub struct TitleReview {
  original : String
  revised : String
  source : String
  target : String
  before : Int32
  after : Int32
}

///|
/// For a manual comparison only, a complete identical flank of at least
/// 40 non-space characters may reach the observed edge of the abstract.
/// A short common substring of a longer flank does not qualify.
fn to_edge(s : String, t : String, before : Bool) -> Int32? {
  match compare_side(s, t, before) {
    Some(length) => return Some(length)
    None => ()
  }
  if s != t || s.length() > 560 {
    return None
  }
  let mut width = 0
  let mut letters = 0
  for ch in s {
    let cp = ch.to_int()
    if cp != 32 {
      width += 1
    }
    if cp is (65..<=90 | 97..<=122 | 0xc0..<=0x2af | 0x3400..<=0x9fff) {
      letters += 1
    }
  }
  if width >= 40 && letters >= 25 {
    Some(width)
  } else {
    None
  }
}

///|
/// Check an existing automatic choice held solely for the new title.
/// Re-evaluate both contexts because the title warning alone does not
/// exclude a second change in the sentence or in nearby figures. A repeated
/// occurrence, even a distant one, requires separate review here.
pub fn review_title(a : Cover, b : Cover, unique~ : Bool) -> TitleReview? {
  if !unique {
    return None
  }
  guard a.passage() is Some(x) else { return None }
  guard b.passage() is Some(y) else { return None }
  if x.title == y.title ||
    x.printed_title == y.printed_title ||
    x.heading != y.heading ||
    x.quote != y.quote ||
    !matching_record(x.stamp, y.stamp) {
    return None
  }
  guard to_edge(x.left, y.left, true) is Some(before) else { return None }
  guard to_edge(x.right, y.right, false) is Some(after) else { return None }
  if before < 64 && after < 64 {
    return None
  }
  Some({
    original: x.printed_title,
    revised: y.printed_title,
    source: x.stamp,
    target: y.stamp,
    before,
    after,
  })
}
