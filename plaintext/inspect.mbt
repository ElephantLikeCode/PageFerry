///|
/// Describes observable text only. A matching excerpt does not prove
/// that the surrounding document or the reader's interpretation agrees.
#derive(Eq, ToJson)
pub(all) enum Difference {
  SameWindow
  EditedContext
  EditedSelection
  SplitPage
}

///|
/// The offsets point into the user's original page strings. The excerpt
/// is separately bounded and made suitable for a one-line display.
#derive(ToJson)
pub struct Candidate {
  target : Range
  continuation : Range?
  excerpt : String
  difference : Difference
  normalized_exact : Bool
  evidence : String
  numeric_change : String
}

///|
#derive(ToJson)
pub struct Inspection {
  source : Range
  excerpt : String
  alignment : String
  reason : String
  risks : Array[String]
  candidates : Array[Candidate]
  invalid_boundaries : Int32
}

///|
/// Compare the complete bounded frame before shortening the display.
/// The marker brackets are presentation only. A literal bracket in
/// a document cannot change our test of the selection boundaries.
priv struct Window {
  quote : String
  left : String
  right : String
}

///|
fn Window::show(self : Window) -> String {
  @citation.passage(self.quote, self.left, self.right)
}

///|
fn Document::window(
  self : Document,
  span : @ferry.Span,
  selected : Range,
) -> Window? {
  guard self.book.frame(span) is Some(scope) else { return None }
  guard self.to_raw(scope) is Some(frame) else { return None }
  guard frame.page == selected.page &&
    frame.start <= selected.start &&
    frame.end >= selected.end else {
    return None
  }
  let s = self.raw[frame.page]
  Some({
    quote: s[selected.start:selected.end].to_owned(),
    left: s[frame.start:selected.start].to_owned(),
    right: s[selected.end:frame.end].to_owned(),
  })
}

///|
fn Document::candidate(
  self : Document,
  old : Window,
  original : String,
  proposal : @ferry.Proposal,
) -> Candidate? {
  guard self.to_raw(proposal.to) is Some(target) else { return None }
  if proposal.continuation is Some(span) {
    guard self.to_raw(span) is Some(tail) else { return None }
    guard self.slice(target) is Some(first) && self.slice(tail) is Some(last) else {
      return None
    }
    // A page seam is a fact to review, not a space we can silently
    // insert or discard between two words or digits.
    return Some({
      target,
      continuation: Some(tail),
      excerpt: @citation.literal(first + " 〔换页〕 " + last),
      difference: SplitPage,
      normalized_exact: proposal.exact,
      evidence: proposal.evidence,
      numeric_change: "",
    })
  }
  guard self.window(proposal.to, target) is Some(next) else { return None }
  let difference = if old.quote != next.quote {
    EditedSelection
  } else if old.left != next.left || old.right != next.right {
    EditedContext
  } else {
    SameWindow
  }
  let excerpt = next.show()
  Some({
    target,
    continuation: None,
    excerpt,
    difference,
    normalized_exact: proposal.exact,
    evidence: proposal.evidence,
    numeric_change: @citation.number_caption(original, excerpt),
  })
}

///|
/// Run the same candidate engine as the PDF reader, then check raw text and
/// context separately. Whitespace-eliding retrieval alone cannot distinguish
/// "now here" and "nowhere". No geometry or permission to write is inferred.
pub fn Document::inspect(
  self : Document,
  revised : Document,
  original : Range,
) -> Result[Inspection, InputError] {
  let span = match self.to_search(original) {
    Err(e) => return Err(e)
    Ok(x) => x
  }
  guard self.window(span, original) is Some(old) else {
    return Err(InvalidBoundary)
  }
  let excerpt = old.show()
  let verdict = @ferry.locate(self.book, revised.book, span)
  let candidates = []
  for choice in verdict.choices {
    if revised.candidate(old, excerpt, choice) is Some(item) {
      candidates.push(item)
    }
  }
  let invalid_boundaries = verdict.choices.length() - candidates.length()
  Ok({
    source: original,
    excerpt,
    alignment: verdict.status,
    reason: verdict.reason,
    risks: verdict.risks,
    candidates,
    invalid_boundaries,
  })
}

///|
/// Convert one candidate to a pending Markdown row. With no chosen index,
/// keep the source visible and leave the destination explicitly unlocated.
pub fn Inspection::entry(self : Inspection, index? : Int32) -> @citation.Entry? {
  let target : @citation.Excerpt? = match index {
    None => None
    Some(i) => {
      if i < 0 || i >= self.candidates.length() {
        return None
      }
      let c = self.candidates[i]
      let last = match c.continuation {
        Some(tail) => tail.page
        None => c.target.page
      }
      Some({ first: c.target.page, last, text: c.excerpt, })
    }
  }
  Some({
    decision: Pending,
    source: {
      first: self.source.page,
      last: self.source.page,
      text: self.excerpt,
    },
    target,
    visual: false,
    proof: None,
    headings: None,
  })
}

///|
/// Match a quoted fragment once. For multiple annotations, retain the
/// two Documents and call select and inspect on each original range.
pub fn compare(
  old : Array[String],
  revised : Array[String],
  exact : String,
  prefix~ : String = "",
  suffix~ : String = "",
  page? : Int32,
) -> Result[Inspection, InputError] {
  let source = match Document::new(old) {
    Err(e) => return Err(e)
    Ok(doc) => doc
  }
  let range = match source.select(exact, prefix~, suffix~, page?) {
    Err(e) => return Err(e)
    Ok(x) => x
  }
  match Document::new(revised) {
    Err(e) => Err(e)
    Ok(next) => source.inspect(next, range)
  }
}
