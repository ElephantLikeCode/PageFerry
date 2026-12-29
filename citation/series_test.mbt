///|
fn sample_grid(
  offset : Int32,
  size : Int32,
  x : Double,
  y : Double,
) -> FixedArray[Double] {
  let grid = FixedArray::make(8 * 260, 0.0)
  for i in 0..<260 {
    let g = i * 8
    let digit = i >= offset && i < offset + size
    grid[g] = if digit { x + (i - offset).to_double() * 5.0 } else { 98.0 }
    grid[g + 1] = if digit { y } else { 110.0 }
    grid[g + 2] = grid[g] + 5.0
    grid[g + 3] = grid[g + 1]
    grid[g + 5] = 10.0
    grid[g + 6] = 0.8
    grid[g + 7] = -0.2
  }
  grid
}

///|
test "a complete window tolerates alternating margins and a digit-width change" {
  let proof = @citation.PageSeries::new(7, Leading)
  let view : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  for i in 7..<12 {
    assert_true(proof.base() is None)
    let label = (i + 1).to_string()
    let n = label.length()
    let lines : FixedArray[Int32] = [0, n, 72, 163, 230]
    let x = if i % 2 == 0 { 65.0 } else { 528.0 }
    let grid = sample_grid(0, n, x, 42.0)
    assert_true(proof.expects(i, label, 260, lines))
    assert_true(proof.append(i, label, lines, grid, view, 1.0))
    // A mutable host must not be able to change previous measurements.
    view[3] = 900.0
    grid[1] = 700.0
    view[3] = 800.0
  }
  assert_eq(proof.base(), Some(1))
  assert_false(proof.expects(12, "13", 260, [0, 2, 40]))
}

///|
test "a terminal range may be offset, with no sentinel line" {
  let seq = @citation.PageSeries::new(3, Trailing)
  let lines : FixedArray[Int32] = [0, 73, 130, 201, 257]
  for i in 3..<8 {
    let g = sample_grid(257, 3, 300.0, 40.0 + i.to_double() * 0.35)
    assert_true(
      seq.append(i, (994 + i - 3).to_string(), lines, g, [0, 0, 600, 800], 1.0),
    )
  }
  assert_eq(seq.base(), Some(991))
  let bad = @citation.PageSeries::new(2, Trailing)
  assert_false(bad.expects(2, "002", 260, lines))
  assert_false(bad.expects(2, "2", 260, lines))
  assert_false(bad.expects(2, "19", 260, [0, 80, 127, 201, 257, 260]))
  assert_false(bad.expects(2, "19", 260, [0, 80, 127, 201, 230]))
  assert_false(bad.expects(2, "19", 260, [0, 80, 127, 127, 257]))
  assert_true(
    bad.append(
      2,
      "992",
      lines,
      sample_grid(257, 3, 300, 40),
      [0, 0, 600, 800],
      1,
    ),
  )
  assert_false(bad.expects(3, "994", 260, lines))
  assert_false(
    bad.append(
      3,
      "993",
      lines,
      sample_grid(257, 3, 300, 42),
      [0, 0, 600, 800],
      1,
    ),
  )
  assert_false(bad.expects(3, "993", 260, lines))
}

///|
test "missing, misplaced, malformed and ambiguous labels do not prove a sequence" {
  let view : FixedArray[Double] = [0, 0, 600, 800]
  let lines : FixedArray[Int32] = [0, 1, 40, 85]
  let proof = @citation.PageSeries::new(0, Leading)
  assert_false(proof.expects(0, "01", 260, lines))
  assert_false(proof.expects(0, "1", 170, lines))
  assert_false(proof.expects(0, "I", 260, lines))
  assert_false(proof.expects(1, "2", 260, lines))
  assert_false(proof.expects(0, "1", 260, [0, 1]))
  assert_false(proof.expects(0, "1", 260, [1, 2, 40]))
  for
    change in [
      (1, 750.0),
      (1, 200.0),
      (1, 0.0),
      (4, 1.0),
      (5, 3.0),
      (0, -0.5),
      (2, 602.0),
      (9, 43.0),
      (9, 0.0),
      (1, 0.0 / 0.0),
    ] {
    let trial = @citation.PageSeries::new(0, Leading)
    let g = sample_grid(0, 1, 71, 40)
    g[change.0] = change.1
    assert_false(trial.append(0, "1", lines, g, view, 1))
    assert_true(trial.base() is None)
  }
  let invalid = @citation.PageSeries::new(0, Leading)
  assert_false(invalid.append(0, "1", lines, [], view, 1))
  assert_false(invalid.expects(0, "1", 260, lines))
}

///|
test "inconsistent same-side position, centre height or page box" {
  for variant in 0..<4 {
    let proof = @citation.PageSeries::new(0, Leading)
    for i in 0..<5 {
      let view : FixedArray[Double] = [0, 0, 600, 800]
      let grid = sample_grid(0, 1, 100, 38)
      if i == 4 {
        match variant {
          0 => grid[0] = 117
          1 => grid[5] = 10.5
          2 => view[3] = 800.2
          _ => grid[1] = 39.5
        }
      }
      let ok = proof.append(
        i,
        (i + 1).to_string(),
        [0, 1, 42, 93],
        grid,
        view,
        1,
      )
      assert_eq(ok, i != 4 || variant != 0)
    }
    assert_true(proof.base() is None)
  }
}

///|
test "reprinting checks the page separately from the quote" {
  let a : @citation.MovedPage = {
    page: 8,
    start: 256,
    boundary: 1,
    units: 801,
    label: "9",
    printed: "9",
    words: "Methods in section 2003",
    opening: "Methods",
    closing: "Conclusion",
  }
  let b = {
    ..a,
    page: 9,
    start: 257,
    boundary: 2,
    label: "",
    printed: "10",
    words: "Methods in section 2026",
  }
  assert_true(@citation.moved_page(a, b))
  assert_true(@citation.heading_alert("9", "10", 8, 9, 20, 21))
  assert_false(@citation.heading_alert("9", "10", 8, 9, 20, 9))
  assert_false(@citation.moved_page(a, { ..b, label: "11", }))
  assert_false(@citation.moved_page(a, { ..b, start: 256, }))
  assert_false(@citation.moved_page(a, { ..b, closing: "Amended", }))
  assert_false(
    @citation.moved_page(a, { ..b, words: "methods in section 2003", }),
  )
  assert_false(@citation.page_words("X 00000", "X 11111"))
  assert_false(@citation.page_words("10 %", "10% "))
  assert_false(@citation.page_words("+38", "-38"))
}

///|
test "a ligature requires shared geometry and unedited adjacent raw glyphs" {
  let text = " ".repeat(12) + "fi" + " ".repeat(12)
  assert_true(@citation.ligature_ending(text, 12, 14))
  assert_false(@citation.ligature_ending(text, 11, 14))
  assert_false(@citation.ligature_ending("x".repeat(26), 12, 14))
  let g = sample_grid(0, 1, 120, 40)
  let h = g.copy()
  assert_true(@citation.shared_boundary(g, 12, 14, h, 12, 14, text, text))
  assert_false(
    @citation.shared_boundary(g, 12, 14, h, 12, 14, text, text + " "),
  )
  h[8 * 17] += 0.01
  assert_false(@citation.shared_boundary(g, 12, 14, h, 12, 14, text, text))
  g[8 * 13] += 0.01
  assert_false(@citation.shared_boundary(g, 12, 14, g, 12, 14, text, text))
  let q : FixedArray[Double] = [0, 1, 2, 3, 4, 5, 6, 7]
  assert_true(@citation.close_quad(q, [0.01, 1.9, 2, 3, 4, 5, 6, 7]))
  assert_false(@citation.close_quad(q, [0.015, 1, 2, 3, 4, 5, 6, 7]))
  assert_false(@citation.close_quad(q, [0, 2, 2, 3, 4, 5, 6, 7]))
  assert_false(@citation.close_quad(q, []))
}
