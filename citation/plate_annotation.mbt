///|
/// What can be supported by the two text layers. A number never identifies
/// a drawing, a panel or the reader's intent. The source and target words
/// are literal printings. Prefixes are the comparison text, with line wraps
/// and presentation ligatures folded. Only the last field is for automation.
/// The host must still check the annotation, both pages and the export.
#derive(Eq, Debug, ToJson)
pub struct CaptionCheck {
  number : Int32
  before : String
  after : String
  old_lead : String
  new_lead : String
  old_tail : String
  new_tail : String
  shared_lead : Bool
  attested : Bool
  close : Bool
  verified : Bool
}

///|
/// Look for exactly one physical dash followed by a line break *inside*
/// the selection, in one edition only. A nearby cut is not enough.
fn ReflowPage::interior_break(
  self : ReflowPage,
  lo : Int32,
  hi : Int32,
) -> Int32 {
  let mut found = -1
  for (at, _) in self.breaks {
    if at >= hi {
      break
    }
    if at > lo {
      if found >= 0 {
        return -2
      }
      found = at - lo
    }
  }
  found
}

///|
/// Follow the last token to its actual boundary. A changed last digit
/// is significant even if the first digit just fits in the window.
fn ReflowPage::trailing_text(self : ReflowPage, hi : Int32) -> String {
  let mut k = (hi + 144).min(self.text.length())
  while k < self.text.length() && self.text[k] != ' ' && k < hi + 192 {
    k += 1
  }
  while k < self.text.length() && self.text[k].to_int() is (0xdc00..<=0xdfff) {
    k += 1
  }
  self.text[hi:k].to_owned()
}

///|
/// Compare through the next 144 code units and the rest of the token,
/// or through a shorter, complete sentence at the end of one printing.
/// Every newly joined word in this extra window needs independent proof.
fn ReflowPage::caption_tail(
  self : ReflowPage,
  hi : Int32,
  peer : ReflowPage,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
  x : String,
  y : String,
) -> Bool {
  let n = x.length().min(y.length())
  if n < 48 || n >= 192 || x[:n] != y[:n] {
    return false
  }
  if n < 144 {
    let stop = fn(p : ReflowPage, k : Int32) {
      (p.text[k - 1] == '.' || p.text[k - 1] == '!' || p.text[k - 1] == '?') &&
      (k == p.text.length() || p.text[k] == ' ')
    }
    if !stop(self, hi + n) || !stop(peer, end + n) {
      return false
    }
  } else if x.length() != y.length() {
    return false
  }
  for
    (from, to, left, right, grid) in [
      (self, peer, hi, end, g),
      (peer, self, end, hi, h),
    ] {
    let mut count = 0
    for (at, raw) in from.breaks {
      if at < left {
        continue
      }
      if at >= left + n {
        break
      }
      count += 1
      if count > 6 {
        return false
      }
      if !to.breaks.any(q => {
          q.0 == right + at - left && to.page.raw[q.1] == from.page.raw[raw]
        }) &&
        !from.page.physical_cut(raw, grid, from.book, to.book, true) {
        return false
      }
    }
  }
  true
}

///|
/// A multi-word quote moved with its figure. Verify the reciprocal
/// address in two independent books. The display-only relaxed gap is
/// never passed on to common_caption. Even a tiny changed caption
/// prefix or an ambiguous spelling must stay in the review queue.
pub fn ReflowPage::caption_note(
  self : ReflowPage,
  first : Int32,
  last : Int32,
  peer : ReflowPage,
  start : Int32,
  end : Int32,
  g : FixedArray[Double],
  h : FixedArray[Double],
) -> CaptionCheck? {
  guard self.interval(first, last) is Some((lo, hi)) else { return None }
  guard peer.interval(start, end) is Some((a, b)) else { return None }
  if hi - lo < 16 ||
    hi - lo > 320 ||
    last - first > 240 ||
    end - start > 240 ||
    hi - lo != b - a ||
    self.text[lo:hi] != peer.text[a:b] ||
    !self.text[lo:hi].contains(" ") {
    return None
  }
  let l = self.interior_break(lo, hi)
  let r = peer.interior_break(a, b)
  if !((l > 0 && r == -1) || (r > 0 && l == -1)) {
    return None
  }
  let offset = l.max(r)
  guard self.word_at(lo + offset) is Some((word, before)) else { return None }
  guard peer.word_at(a + offset) is Some((same, after)) else { return None }
  if word != same ||
    before == after ||
    (if l > 0 { after != word } else { before != word }) {
    return None
  }
  guard self.caption_start(first, last, g, display_only=true)
    is Some((number, u)) else {
    return None
  }
  guard peer.caption_start(start, end, h, display_only=true) is Some((label, v)) else {
    return None
  }
  if number != label ||
    u > lo ||
    v > a ||
    lo - u > 2400 ||
    a - v > 2400 ||
    self.suggest(first, last, peer) != Some((start, end)) ||
    peer.suggest(start, end, self) != Some((first, last)) {
    return None
  }
  let (cut_page, grid, at) = if l > 0 {
    (self, g, lo + l)
  } else {
    (peer, h, a + r)
  }
  let cut = cut_page.raw_at[at] - 2
  if !line_dash(cut_page.page.raw, cut) {
    return None
  }
  let witnessed = cut_page.page.physical_cut(
    cut,
    grid,
    self.book,
    peer.book,
    true,
  )
  let shared = self.common_caption(first, last, peer, start, end, g, h) ==
    Some(number)
  let old_tail = self.trailing_text(hi)
  let new_tail = peer.trailing_text(b)
  let close = self.caption_tail(hi, peer, b, g, h, old_tail, new_tail)
  let verified = witnessed &&
    shared &&
    close &&
    (
      self.compare_wrap(first, last, peer, start, end, g, h) == VerifiedWrap ||
      self.offset_wrap(first, last, peer, start, end, g, h)
    )
  Some({
    number,
    before,
    after,
    old_lead: self.text[u:lo].to_owned(),
    new_lead: peer.text[v:a].to_owned(),
    shared_lead: shared,
    attested: witnessed,
    old_tail,
    new_tail,
    close,
    verified,
  })
}
