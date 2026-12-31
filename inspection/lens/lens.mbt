// All coordinates use a top-left origin in the displayed page's viewport.
// Rotation, user units and the crop box have already been applied by the PDF reader.

///|
/// A complete view, or an end of the first or last supplied rectangle.
/// The rectangle order comes from the annotation. It need not be reading order.
#derive(Eq, Debug)
pub(all) enum Focus {
  Whole
  FirstLeft
  FirstRight
  LastRight
}

///|
/// A rectangle contained in the visible page. Scale both axes equally when drawing.
#derive(Eq, Debug)
pub(all) struct Window {
  left : Double
  top : Double
  width : Double
  height : Double
}

///|
priv struct Bounds {
  x0 : Double
  y0 : Double
  x1 : Double
  y1 : Double
}

///|
fn smaller(a : Double, b : Double) -> Double {
  if a < b {
    a
  } else {
    b
  }
}

///|
fn larger(a : Double, b : Double) -> Double {
  if a > b {
    a
  } else {
    b
  }
}

///|
fn frame(quads : FixedArray[Double], first : Int32) -> Bounds? {
  let x = quads[first]
  let y = quads[first + 1]
  let mut l = x
  let mut r = x
  let mut t = y
  let mut b = y
  for i = first; i < first + 8; i = i + 2 {
    let a = quads[i]
    let c = quads[i + 1]
    guard a.is_finite() && c.is_finite() else { return None }
    l = smaller(l, a)
    r = larger(r, a)
    t = smaller(t, c)
    b = larger(b, c)
  }
  guard r > l && b > t else { return None }
  Some({ x0: l, x1: r, y0: t, y1: b, })
}

///|
/// Compute a view of an existing mark, without interpreting or changing it.
/// Each group of eight numbers holds four (x, y) pairs, in viewport units.
/// Whole contains every visible point. End views leave room for the adjacent
/// unmarked word. Use compact on a narrow display to see fewer, larger letters.
/// Returns None for invalid geometry, more than 2000 quads, or a rectangle
/// entirely outside the page. This is a viewing aid, never a match decision.
pub fn window(
  page_width : Double,
  page_height : Double,
  quads : FixedArray[Double],
  focus : Focus,
  compact : Bool,
) -> Window? {
  guard page_width.is_finite() &&
    page_height.is_finite() &&
    page_width > 0.0 &&
    page_height > 0.0 &&
    page_width <= 1000000.0 &&
    page_height <= 1000000.0 &&
    quads.length() >= 8 &&
    quads.length() % 8 == 0 &&
    quads.length() <= 16000 else {
    return None
  }
  guard frame(quads, 0) is Some(head) else { return None }
  let mut last = head
  let mut l = page_width
  let mut r = 0.0
  let mut t = page_height
  let mut b = 0.0
  for i = 0; i < quads.length(); i = i + 8 {
    guard frame(quads, i) is Some(box) else { return None }
    guard box.x1 > 0.0 &&
      box.y1 > 0.0 &&
      box.x0 < page_width &&
      box.y0 < page_height else {
      return None
    }
    l = smaller(l, box.x0)
    r = larger(r, box.x1)
    t = smaller(t, box.y0)
    b = larger(b, box.y1)
    last = box
  }
  let whole = focus == Whole
  let edge = if focus == LastRight { last } else { head }
  let em = larger(2.0, smaller(edge.y1 - edge.y0, 60.0))
  let pad = em * 1.6
  let span = if compact { 15.0 } else { 20.0 }
  let width = smaller(
    page_width,
    if whole {
      larger(span * em, r - l + pad * 2.0)
    } else {
      span * em * 0.72
    },
  )
  let height = smaller(
    page_height,
    if whole {
      larger(width * 0.39, b - t + pad * 2.0)
    } else {
      larger(width * 0.4, edge.y1 - edge.y0 + em * 2.0)
    },
  )
  let x = match focus {
    Whole => (l + r - width) / 2.0
    FirstLeft => edge.x0 - width * 0.29
    FirstRight | LastRight => edge.x1 - width * 0.71
  }
  let y = (if whole { t + b } else { edge.y0 + edge.y1 }) / 2.0 - height / 2.0
  Some({
    left: larger(0.0, smaller(page_width - width, x)),
    top: larger(0.0, smaller(page_height - height, y)),
    width,
    height,
  })
}
