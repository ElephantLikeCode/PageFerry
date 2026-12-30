///|
/// Construct a page painted in the order running head, folio, body.
/// Raw offsets include spaces even though the search index omits them.
fn counter_fixture(
  n : Int32,
  total : Int32,
  x~ : Double = 551.0,
  y~ : Double = 15.0,
  duplicate_y~ : Double = -1.0,
) -> (@citation.PrintedPage, FixedArray[Double]) {
  let label = n.to_string() + " of " + total.to_string()
  let word = n.to_string() + "of" + total.to_string()
  let units = word.length()
  let copies = if duplicate_y >= 0.0 { 2 } else { 1 }
  let head = "x".repeat(40)
  let tail = "y".repeat(220 - units * copies)
  let raw = head + "\n" + (label + "\n").repeat(copies) + tail
  let compact = head + word.repeat(copies) + tail
  let starts = FixedArray::make(261, 0)
  let mut j = 0
  for i in 0..<raw.length() {
    if raw[i].to_int() is (10 | 32) {
      continue
    }
    starts[j] = i
    j += 1
  }
  starts[260] = raw.length()
  let lines : FixedArray[Int32] = if copies == 1 {
    [0, 40, 40 + units, 109, 163, 230]
  } else {
    [0, 40, 40 + units, 40 + 2 * units, 109, 163, 230]
  }
  let left = x - 5.0 * units.to_double()
  let g = sample_grid(40, units, left, y)
  if copies == 2 {
    for k in 0..<units {
      let p = 8 * (40 + units + k)
      let q = 8 * (40 + k)
      for h in 0..<8 {
        g[p + h] = g[q + h]
      }
      g[p + 1] = duplicate_y
      g[p + 3] = duplicate_y
    }
  }
  (@citation.PrintedPage::from_layout(compact, raw, starts, lines).unwrap(), g)
}

///|
fn counted(
  n : Int32,
  total : Int32,
  x~ : Double = 551.0,
  y~ : Double = 15.0,
  duplicate_y~ : Double = -1.0,
) -> @citation.PageCounter {
  let (p, g) = counter_fixture(n, total, x~, y~, duplicate_y~)
  p.page_counter(n - 1, total, g, [0.0, 0.0, 600.0, 800.0], 1.0).unwrap()
}

///|
fn run_at(
  n : Int32,
  total : Int32,
  x~ : Double = 551.0,
  duplicate_y~ : Double = -1.0,
) -> @citation.CounterRun {
  let begin = if n == 1 { 1 } else if n == total { n - 2 } else { n - 1 }
  @citation.CounterRun::from_pages(
    n - 1,
    counted(begin, total, x~, duplicate_y~),
    counted(begin + 1, total, x~, duplicate_y~),
    counted(begin + 2, total, x~, duplicate_y~),
  ).unwrap()
}

///|
test "the same footer in extraction order can be discounted, not a count in the text" {
  let old = run_at(2, 53)
  let now = run_at(2, 31)
  assert_true(
    old.explains_difference(["Summary", "2 of 53"], now, ["Summary", "2 of 31"]),
  )
  assert_true(old.explains_difference(["2 of 53"], now, []))
  assert_true(
    run_at(1, 53).explains_difference(["1 of 53"], run_at(1, 31), ["1 of 31"]),
  )
  assert_true(
    run_at(53, 53).explains_difference(["53 of 53"], run_at(54, 54), [
      "54 of 54",
    ]),
  )
  assert_false(
    old.explains_difference(["2 of 53", "2 of 53"], now, ["2 of 31"]),
  )
  assert_false(
    old.explains_difference(["2 of 53", "Results"], now, ["2 of 31", "Methods"]),
  )
  assert_false(
    old.explains_difference(["2 of 53", "Section 4"], now, [
      "2 of 31", "Section 5",
    ]),
  )
  assert_false(
    old.explains_difference(["Participants: 2 of 53"], now, [
      "Participants: 2 of 31",
    ]),
  )
  assert_false(
    old.explains_difference(["2 of 53 completed"], now, ["2 of 31 completed"]),
  )
  assert_false(old.explains_difference(["1 of 53"], now, ["2 of 31"]))
  assert_false(old.explains_difference(["2 of 53"], now, ["2 of 30"]))
  assert_false(old.explains_difference(["Summary"], now, ["Summary"]))
  assert_false(old.explains_difference(["2 of 53"], run_at(6, 31), ["6 of 31"]))
  assert_false(
    old.explains_difference(["2 of 53"], run_at(2, 31, x=554.0), ["2 of 31"]),
  )
}

///|
test "accept overprinted copies only at the very same physical footer" {
  let old = run_at(2, 53, duplicate_y=15.0)
  assert_true(
    old.explains_difference(["2 of 53", "2 of 53"], run_at(2, 31), ["2 of 31"]),
  )
  let view : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  for height in [15.6, 31.0, 369.0] {
    let (p, g) = counter_fixture(2, 53, duplicate_y=height)
    assert_true(p.page_counter(1, 53, g, view, 1.0) is None)
  }
  for height in [0.0, 40.1, 170.0, 365.0, 793.0] {
    let (p, g) = counter_fixture(2, 53, y=height)
    assert_true(p.page_counter(1, 53, g, view, 1.0) is None)
  }
  let (p, g) = counter_fixture(2, 53, x=111.0)
  assert_true(p.page_counter(1, 53, g, view, 1.0) is None)
}

///|
test "reject stale totals, missing physical evidence, slanted or scattered glyphs" {
  let (p, g) = counter_fixture(2, 53)
  let view : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  assert_true(p.page_counter(1, 53, g, view, 1.0) is Some(_))
  for i in [-1, 0, 2, 52, 53] {
    assert_true(p.page_counter(i, 53, g, view, 1.0) is None)
  }
  for n in [0, 1, 3, 52, 54] {
    assert_true(p.page_counter(1, n, g, view, 1.0) is None)
  }
  assert_true(p.page_counter(1, 53, [], view, 1.0) is None)
  assert_true(p.page_counter(1, 53, g, [], 1.0) is None)
  assert_true(p.page_counter(1, 53, g, view, 0.0) is None)
  for cell in 0..<6 {
    let bad = g.copy()
    bad[8 * 42 + cell] += 18.0
    assert_true(p.page_counter(1, 53, bad, view, 1.0) is None)
  }
}

///|
test "page counters cannot be reused out of sequence or across layouts" {
  let a = counted(9, 31)
  let b = counted(10, 31)
  let c = counted(11, 31)
  assert_true(@citation.CounterRun::from_pages(9, a, b, c) is Some(_))
  assert_true(@citation.CounterRun::from_pages(8, a, b, c) is None)
  assert_true(@citation.CounterRun::from_pages(9, b, a, c) is None)
  assert_true(@citation.CounterRun::from_pages(9, a, a, c) is None)
  assert_true(
    @citation.CounterRun::from_pages(9, a, counted(10, 35), c) is None,
  )
  assert_true(
    @citation.CounterRun::from_pages(9, a, b, counted(11, 31, y=18.0)) is None,
  )
  assert_true(
    @citation.CounterRun::from_pages(9, a, counted(10, 31, x=547.0), c) is None,
  )
}
