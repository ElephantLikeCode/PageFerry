///|
/// The adapters retain a reversible map from normalized UTF-16 to page geometry.
/// Each offset in lines is the beginning of a visual line. Pages are zero based.
#derive(FromJson, ToJson)
pub(all) struct Page {
  text : String
  lines : Array[Int32]
}

///|
/// A half-open range on one page. A cross-page annotation must be split.
#derive(FromJson, ToJson, Eq)
pub(all) struct Span {
  page : Int32
  start : Int32
  end : Int32
}

///|
#derive(ToJson)
pub(all) struct Proposal {
  to : Span
  continuation : Span?
  exact : Bool
  text_score : Int32
  context_score : Int32
  score : Int32
  evidence : String
}

///|
#derive(ToJson)
pub(all) struct Verdict {
  status : String
  reason : String
  choices : Array[Proposal]
  risks : Array[String]
}

///|
#derive(FromJson)
pub(all) struct Book {
  pages : Array[Page]
}

///|
pub fn Book::check(self : Book) -> Bool {
  for p in self.pages {
    let mut last = -1
    for offset in p.lines {
      if offset <= last || offset < 0 || offset > p.text.length() {
        return false
      }
      last = offset
    }
  }
  true
}

///|
pub fn Book::valid(self : Book, s : Span) -> Bool {
  s.page >= 0 &&
  s.page < self.pages.length() &&
  s.start >= 0 &&
  s.end > s.start &&
  s.end <= self.pages[s.page].text.length()
}

///|
fn cut(s : String, i : Int32, j : Int32) -> String {
  let a = i.max(0)
  let b = j.min(s.length())
  if a >= b {
    ""
  } else {
    s[a:b].to_owned()
  }
}

///|
fn Book::quote(self : Book, span : Span) -> String {
  let s = self.pages[span.page].text
  cut(s, span.start, span.end)
}

///|
fn Book::left(self : Book, span : Span, n : Int32) -> String {
  cut(self.pages[span.page].text, span.start - n, span.start)
}

///|
fn Book::right(self : Book, span : Span, n : Int32) -> String {
  cut(self.pages[span.page].text, span.end, span.end + n)
}

///|
/// Sorted line offsets permit logarithmic lookup even on a dense page.
fn Page::line(self : Page, pos : Int32) -> Int32 {
  let mut lo = 0
  let mut hi = self.lines.length()
  while lo < hi {
    let mid = (lo + hi) / 2
    if self.lines[mid] <= pos {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  lo - 1
}

///|
fn Page::row(self : Page, i : Int32) -> String {
  if i < 0 || i >= self.lines.length() {
    return ""
  }
  let j = if i + 1 < self.lines.length() {
    self.lines[i + 1]
  } else {
    self.text.length()
  }
  cut(self.text, self.lines[i], j)
}

///|
/// Never silently truncate the candidate pool. A saturated search triggers review.
fn Book::occurrences(self : Book, q : String, cap : Int32) -> Array[Span] {
  let hits = []
  if q.is_empty() {
    return hits
  }
  for k, p in self.pages {
    let mut pos = 0
    while pos + q.length() <= p.text.length() {
      match p.text[pos:].find(q[:]) {
        None => break
        Some(j) => {
          let a = pos + j
          hits.push({ page: k, start: a, end: a + q.length(), })
          if hits.length() >= cap {
            return hits
          }
          pos = a + 1
        }
      }
    }
  }
  hits
}

///|
fn refusal(why : String) -> Verdict {
  { status: "missing", reason: why, choices: [], risks: [], }
}
