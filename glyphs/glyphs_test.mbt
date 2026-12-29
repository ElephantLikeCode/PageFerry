///|
test "half open edges, reading order, overlap, and original arrays can change" {
  let counts : FixedArray[Int32] = [2, 0, 2]
  let boxes : FixedArray[Double] = [
    0, 10, 2, 12, 2, 10, 4, 12, 0, 0, 2, 2, 2, 0, 4, 2,
  ]
  let page = @glyphs.GlyphSheet::new(counts, boxes).unwrap()
  counts[0] = 0
  boxes[0] = 100
  assert_eq(page.covered([1, 1, 3, 11]), Some([(2, 0)]))
  assert_eq(
    page.covered([1, 1, 4, 2, 1, 11, 4, 12, 0, 0, 6, 14]),
    Some([(0, 0), (0, 1), (2, 0), (2, 1)]),
  )
  assert_eq(page.covered([]), Some([]))
  assert_eq(page.covered([10, 0, 11, 14]), Some([]))
  assert_eq(page.covered([0, 0, 8, 12], max_visits=3), None)
  assert_eq(page.covered([0, 0, 8, 12], max_visits=4).unwrap().length(), 4)
}

///|
test "reject malformed geometry, keep zero width glyphs" {
  let invalid : Array[FixedArray[Int32]] = [[1, -1], [1, 1], [0]]
  for counts in invalid {
    let widths : FixedArray[Int32] = counts
    assert_true(@glyphs.GlyphSheet::new(widths, [0, 0, 1, 1]) is None)
  }
  assert_true(@glyphs.GlyphSheet::new([1], [0, 0, 1]) is None)
  assert_true(@glyphs.GlyphSheet::new([1], [0, 3, 3, 2]) is None)
  assert_true(@glyphs.GlyphSheet::new([1], [0, 0, 100000000, 1]) is None)
  let page = @glyphs.GlyphSheet::new([1], [2, 0, 2, 1]).unwrap()
  assert_eq(page.covered([2, 0, 3, 1]), Some([(0, 0)]))
  assert_eq(page.covered([0, 1, 2]), None)
  assert_eq(page.covered([0, 0, 0, 1]), None)
  assert_eq(page.covered([0, 0, 1, 1, 2, 2, 0, 1]), None)
  assert_eq(page.covered([0, 0, 1, 1], max_visits=-1), None)
}

///|
test "ordered comparison, repeated addresses and near boundary" {
  let wanted = [(0, 1), (0, 2)]
  assert_true(@glyphs.check_glyphs([], []) is None)
  assert_true(@glyphs.check_glyphs(wanted, [(-1, 0)]) is None)
  assert_true(@glyphs.check_glyphs([(0, -1)], wanted) is None)
  assert_eq(@glyphs.check_glyphs(wanted, wanted).unwrap().coverage, Identical)
  assert_eq(
    @glyphs.check_glyphs(wanted, [(0, 2), (0, 1)]).unwrap().coverage,
    Reordered,
  )
  assert_eq(
    @glyphs.check_glyphs(wanted, [(0, 1), (0, 1), (0, 2)]).unwrap().coverage,
    Reordered,
  )
  assert_eq(
    @glyphs.check_glyphs(wanted, [(0, 1)]).unwrap().coverage,
    MissingGlyphs,
  )
  assert_eq(
    @glyphs.check_glyphs(wanted, [(0, 1), (0, 2), (0, 3)]).unwrap().coverage,
    ExtraGlyphs,
  )
  assert_eq(@glyphs.check_glyphs(wanted, [(1, 2)]).unwrap().coverage, Disjoint)
  assert_eq(@glyphs.check_glyphs(wanted, []).unwrap().coverage, Empty)
  let exact = Array::makei(10, i => (0, i))
  let first = @glyphs.check_glyphs(exact, Array::makei(10, i => (0, i + 1))).unwrap()
  let second = @glyphs.check_glyphs(exact, Array::makei(10, i => (0, i + 2))).unwrap()
  assert_eq(first.coverage, Shifted)
  assert_eq((first.common, first.missing, first.extra), (9, 1, 1))
  assert_true(first.close())
  assert_false(second.close())
}

///|
test "compare the height index with a direct scan on interleaved columns" {
  let n = 157
  let boxes = FixedArray::makei(n * 4, i => {
    let k = i / 4
    let v = if i % 2 == 0 { k * 31 % 39 } else { k * 7 % 17 }
    (v + (if i % 4 < 2 { 0 } else { 2 })).to_double()
  })
  let page = @glyphs.GlyphSheet::new([n], boxes).unwrap()
  for i in 0..<256 {
    let left = (i * 3 % 45 - 2).to_double()
    let top = (i * 5 % 21 - 3).to_double()
    let right = left + (1 + i % 20).to_double()
    let bottom = top + (1 + i % 9).to_double()
    let expected = []
    for k in 0..<n {
      let x = boxes[4 * k] + 1
      let y = boxes[4 * k + 1] + 1
      if (x >= left && x < right && y >= top && y < bottom) ||
        (x >= 7 && x < 11 && y >= 3 && y < 12) {
        expected.push((0, k))
      }
    }
    assert_eq(
      page.covered([left, top, right, bottom, 7, 3, 11, 12]),
      Some(expected),
    )
  }
}
