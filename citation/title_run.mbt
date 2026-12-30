///|
/// Evidence for ownership when reflow moves an unrelated line in or
/// out of the reader's 24-line heading window. Require the same printed
/// numbered heading on a line of its own. From that heading all the
/// way through the selection and the far context no words may change.
fn ReflowPage::title_run(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  title : String,
) -> (String, Int32)? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  if title.length() < 18 ||
    title.length() > 84 ||
    title.contains("\n") ||
    self.book.folded.classify(title) != Unique {
    return None
  }
  let raw = self.page.raw
  guard raw.find(title[:]) is Some(i) else { return None }
  let cut = i + title.length()
  if i < 1 ||
    cut >= raw.length() ||
    raw[i - 1] != '\n' ||
    raw[cut] != '\n' ||
    cut >= self.page.starts[first] {
    return None
  }
  let at = self.offset(i)
  if lo - at < title.length() + 72 ||
    hi + 96 - at > 2000 ||
    hi + 96 > self.text.length() {
    return None
  }
  let key = self.text[at:hi + 96].to_owned()
  if !key.has_prefix(title[:]) || !clean_prose(key) {
    return None
  }
  Some((key, lo - at))
}

///|
/// Additional narrow guard for verified wraps only. Neither an outline
/// conflict nor a difference in the nearest title is resolved here.
pub fn ReflowPage::same_title_run(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
  title : String,
) -> Bool {
  guard self.title_run(first, last, title) is Some(left) else { return false }
  guard peer.title_run(start, end, title) is Some(right) else { return false }
  left == right
}
