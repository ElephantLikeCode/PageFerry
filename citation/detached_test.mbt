///|
fn example_leaf(label : String) -> @citation.PrintedPage {
  let prefix = "x".repeat(40)
  let text = prefix + label + "y".repeat(220 - label.length())
  @citation.PrintedPage::from_layout(
    text,
    text,
    FixedArray::makei(261, i => i),
    [0, 40, 40 + label.length(), 109, 163, 230],
  ).unwrap()
}

///|
test "footers painted before the body remain valid only at the measured foot" {
  let rect : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  let first = @citation.PageSeries::new(0, Trailing)
  let last = @citation.PageSeries::new(10, Trailing)
  for i in 0..<5 {
    let g = sample_grid(40, 3, 293.0, 35.0)
    let x = example_leaf((100 + i).to_string())
    let y = example_leaf((110 + i).to_string())
    assert_true(first.append_at_foot(i, 100, x, g, rect, 1.0))
    assert_true(last.append_at_foot(i + 10, 100, y, g, rect, 1.0))
    if i < 4 {
      assert_eq(first.base(), None)
      assert_eq(last.base(), None)
    }
  }
  assert_eq(first.base(), Some(100))
  assert_eq(last.base(), Some(100))
}

///|
test "a second footer, an isolated number in the body or bad geometry is a hard failure" {
  let page = example_leaf("400")
  let rect : FixedArray[Double] = [0.0, 0.0, 600.0, 800.0]
  for issue in 0..<8 {
    let s = @citation.PageSeries::new(0, Trailing)
    let g = sample_grid(40, 3, 293.0, 35.0)
    let mut unit = 1.0
    match issue {
      0 => g[8 * 230 + 1] = 30.0
      1 => g[8 * 40 + 1] = 160.0
      2 => g[8 * 41 + 2] = g[8 * 41] - 2.0
      3 => g[8 * 42 + 5] = 0.0
      4 => g[8 * 40] = 8.0
      5 => g[8 * 40 + 4] = 2.5
      6 => g[8 * 42 + 1] = 36.0
      _ => unit = 0.0
    }
    assert_false(s.append_at_foot(0, 400, page, g, rect, unit))
    assert_false(
      s.append_at_foot(0, 400, page, sample_grid(40, 3, 293.0, 35.0), rect, 1.0),
    )
    assert_eq(s.base(), None)
  }
  let s = @citation.PageSeries::new(0, Trailing)
  assert_false(
    s.append_at_foot(0, 401, page, sample_grid(40, 3, 293.0, 35.0), rect, 1.0),
  )
}

///|
test "appended pages require exact spans, two end samples and the same title and conference" {
  let base = "Proceedings of the 2024 Symposium on the History of Printing, pages 400-"
  let date = "\nNovember 12-16, 2024 ©2024 Society for Historical Printing"
  let title = "\nStamps from the archives of a maritime museum"
  let first = base + "409" + date + title
  let other = base +
    "411" +
    date.replace_all(old=" ©", new=". ©") +
    "." +
    title
  let (old, a) = proof_sheet(first)
  let index = @citation.PassageIndex::new([old])
  fn evidence(s : String, front : Int32, last : Int32, total : Int32) -> Bool {
    let (t, b) = proof_sheet(s)
    a.complete_imprint(
      b,
      index,
      @citation.PassageIndex::new([t]),
      10,
      total,
      400,
      400,
      front,
      last,
      [],
      [],
    )
  }
  assert_true(evidence(other, 400, 400, 12))
  assert_false(evidence(other, 400, 401, 12))
  assert_false(evidence(other, 401, 400, 12))
  assert_false(evidence(other, 400, 400, 11))
  assert_false(evidence(other, 400, 400, 13))
  assert_false(
    evidence(
      other
      .replace_all(old="2024 ©", new="2023 ©")
      .replace_all(old="©2024", new="©2023"),
      400,
      400,
      12,
    ),
  )
  assert_false(
    evidence(other.replace_all(old="Stamps", new="Drawings"), 400, 400, 12),
  )
  assert_false(
    evidence(other.replace_all(old="Society", new="Commission"), 400, 400, 12),
  )
  assert_false(
    evidence(other.replace_all(old="12-16", new="13-16"), 400, 400, 12),
  )
  let (_, b) = proof_sheet(other)
  assert_true(a.stable_opening(b))
  let (_, altered) = proof_sheet(other.replace_all(old="16,", new="15,"))
  assert_false(a.stable_opening(altered))
}

///|
test "a byline fragment is never endorsed by its text alone" {
  let title = "\nHistorical catalogues of maritime museum collections"
  let header = "Proceedings of the 2024 Symposium on the History of Printing, pages 400-"
  let details = "\nNovember 12-16, 2024 ©2024 Society for Historical Printing" +
    title
  let sample = "\nRobin Mercer and Alex Park\n" +
    "A collection of documents was assembled on the docks before it travelled over the hills.\n".repeat(
      8,
    )
  let x = header + "409" + details + sample
  let y = header + "411" + details + sample
  let a = printed(x, "Mercer")
  let b = printed(y, "Mercer")
  let u = @citation.PassageIndex::new([
    x.replace_all(old=" ", new="").replace_all(old="\n", new=""),
  ])
  let v = @citation.PassageIndex::new([
    y.replace_all(old=" ", new="").replace_all(old="\n", new=""),
  ])
  let left = reflow_grid(x)
  let right = reflow_grid(y)
  assert_true(
    a.complete_imprint(b, u, v, 10, 12, 400, 400, 400, 400, left, right),
  )
  assert_false(a.complete_imprint(b, u, v, 10, 12, 400, 400, 400, 400, [], []))
  let pos = y
    .replace_all(old=" ", new="")
    .replace_all(old="\n", new="")
    .find("Mercer")
    .unwrap()
  right[8 * pos] += 2.0
  assert_false(
    a.complete_imprint(b, u, v, 10, 12, 400, 400, 400, 400, left, right),
  )
}

///|
test "an adjacent wrap triggers a check for a full sentence but not for unchanged material" {
  let first = trial_record("conservation")
  let other = trial_record("conserv-\nation")
  let claim = "Thecopycontainsahandwrittennoteinthemargin."
  let a = printed(first, claim)
  let b = printed(other, claim)
  assert_true(a.adjacent_wrap(b))
  assert_true(b.adjacent_wrap(a))
  assert_false(b.adjacent_wrap(b))
  assert_false(printed(first, "note").adjacent_wrap(printed(other, "note")))
}
