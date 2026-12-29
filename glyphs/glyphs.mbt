///|
/// One extracted glyph. The ordinal is its position in the extractor's
/// reading order. Nearby glyphs in a second column need not be adjacent.
priv struct Centre {
  x : Double
  y : Double
  line : Int32
  column : Int32
  ordinal : Int32
}

///|
/// Spatial index for readback of axis-aligned highlights. Use one coordinate
/// space for both the source boxes and the observed rectangles. The caller
/// controls which glyphs count (e.g. whether to skip whitespace). No text,
/// paths, PDF data, or references to the input buffers are retained.
struct GlyphSheet {
  by_height : Array[Centre]
}

///|
fn sane_coord(x : Double) -> Bool {
  x.is_finite() && x.abs() <= 10000000.0
}

///|
/// Supply one glyph count per line, including empty lines, and four numbers
/// (left, top, right, bottom) per glyph in reading order. Zero-width glyphs
/// can occur in real typefaces. Their centre still participates.
pub fn GlyphSheet::new(
  counts : FixedArray[Int32],
  boxes : FixedArray[Double],
) -> GlyphSheet? {
  if counts.length() > 250000 ||
    boxes.length() > 4000000 ||
    boxes.length() % 4 != 0 {
    return None
  }
  let by_height : Array[Centre] = []
  let mut pos = 0
  for line, n in counts {
    if n < 0 || n > (boxes.length() - pos) / 4 {
      return None
    }
    for column in 0..<n {
      let l = boxes[pos]
      let t = boxes[pos + 1]
      let r = boxes[pos + 2]
      let b = boxes[pos + 3]
      if !sane_coord(l) ||
        !sane_coord(t) ||
        !sane_coord(r) ||
        !sane_coord(b) ||
        r < l ||
        b < t {
        return None
      }
      by_height.push({
        x: (l + r) * 0.5,
        y: (t + b) * 0.5,
        line,
        column,
        ordinal: pos / 4,
      })
      pos += 4
    }
  }
  if pos != boxes.length() {
    return None
  }
  by_height.sort_by((a, b) => a.y.compare(b.y))
  Some({ by_height, })
}

///|
fn GlyphSheet::below(self : GlyphSheet, y : Double) -> Int32 {
  let mut lo = 0
  let mut hi = self.by_height.length()
  while lo < hi {
    let mid = lo + (hi - lo) / 2
    if self.by_height[mid].y < y {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  lo
}

///|
/// Return zero-based (line, glyph) addresses in the original reading order.
/// Each centre counts once even if multiple boxes cover it. Tests are
/// half-open: left and top included, right and bottom excluded. An empty
/// selection is valid. Malformed inputs and too much work return None.
pub fn GlyphSheet::covered(
  self : GlyphSheet,
  rectangles : FixedArray[Double],
  max_visits~ : Int32 = 4000000,
) -> Array[(Int32, Int32)]? {
  if rectangles.length() % 4 != 0 ||
    rectangles.length() > 262144 ||
    max_visits < 0 {
    return None
  }
  let found : Array[Centre] = []
  let seen : Map[Int32, Bool] = Map([])
  let mut remaining = max_visits
  for i = 0; i < rectangles.length(); i = i + 4 {
    let l = rectangles[i]
    let t = rectangles[i + 1]
    let r = rectangles[i + 2]
    let b = rectangles[i + 3]
    if !sane_coord(l) ||
      !sane_coord(t) ||
      !sane_coord(r) ||
      !sane_coord(b) ||
      l >= r ||
      t >= b {
      return None
    }
    let start = self.below(t)
    let end = self.below(b)
    if end - start > remaining {
      return None
    }
    remaining -= end - start
    for at in start..<end {
      let p = self.by_height[at]
      if p.x >= l && p.x < r && !seen.contains(p.ordinal) {
        seen[p.ordinal] = true
        found.push(p)
      }
    }
  }
  found.sort_by((p, q) => p.ordinal.compare(q.ordinal))
  Some(found.map(p => (p.line, p.column)))
}

///|
/// A reading-order mismatch remains visible even when the sets coincide.
#derive(Eq, Debug)
pub(all) enum Coverage {
  Identical
  MissingGlyphs
  ExtraGlyphs
  Shifted
  Reordered
  Disjoint
  Empty
}

///|
/// Set counts supply an overlap measure. Only the full sequence, including
/// repetitions, can establish an exact match.
#derive(Eq, Debug)
pub(all) struct GlyphCheck {
  coverage : Coverage
  common : Int32
  missing : Int32
  extra : Int32
}

///|
/// Same-page F1 >= 0.90 using integer arithmetic. Only meaningful on the
/// same page from the same extractor. This says nothing about wording
/// changes elsewhere, or the intent behind the note.
pub fn GlyphCheck::close(self : GlyphCheck) -> Bool {
  self.common > 0 &&
  self.common <= 1000000 &&
  self.missing >= 0 &&
  self.missing <= 1000000 &&
  self.extra >= 0 &&
  self.extra <= 1000000 &&
  2 * self.common >= 9 * (self.missing + self.extra)
}

///|
/// Compare two ordered sequences on one page. An empty reference is
/// unscorable rather than an invitation to report a vacuous success.
pub fn check_glyphs(
  wanted : Array[(Int32, Int32)],
  observed : Array[(Int32, Int32)],
) -> GlyphCheck? {
  if wanted.length() == 0 ||
    wanted.length() > 1000000 ||
    observed.length() > 1000000 {
    return None
  }
  let needed : Map[(Int32, Int32), Bool] = Map([])
  for point in wanted {
    if point.0 < 0 || point.1 < 0 {
      return None
    }
    needed[point] = true
  }
  let actual : Map[(Int32, Int32), Bool] = Map([])
  let mut common = 0
  for point in observed {
    if point.0 < 0 || point.1 < 0 {
      return None
    }
    if !actual.contains(point) {
      actual[point] = true
      if needed.contains(point) {
        common += 1
      }
    }
  }
  let missing = needed.length() - common
  let extra = actual.length() - common
  let coverage = if wanted == observed {
    Identical
  } else if observed.is_empty() {
    Empty
  } else if common == 0 {
    Disjoint
  } else if extra == 0 && missing == 0 {
    Reordered
  } else if extra == 0 {
    MissingGlyphs
  } else if missing == 0 {
    ExtraGlyphs
  } else {
    Shifted
  }
  Some({ coverage, common, missing, extra, })
}
