///|
test "the compound survives even if the neighboring word was wrapped" {
  let flat = "long-term calibration"
  let printed = "long-\nterm calibra-\r\n  tion"
  for (page, q) in [("🌊 " + printed, flat), (flat, printed)] {
    guard find_with_compounds(page, q) is Ok(v) else { fail("input") }
    assert_eq(v.hits.length(), 1)
    let m = v.hits[0]
    assert_true(m.joined)
    assert_eq(
      page[m.start:m.end].to_owned(),
      if q == printed {
        flat
      } else {
        printed
      },
    )
    assert_false(m.unknown_letter || v.truncated)
  }
}

///|
test "mixed breaks in both versions retain printed ranges in order" {
  let first = "time-\nlimited calibra-\ntion"
  let second = "time-limited cali-\nbration"
  guard find_with_compounds(second + ", " + first + ", " + second, first)
    is Ok(h) else {
    fail("order")
  }
  assert_eq(h.hits.map(x => x.joined), [true, false, true])
  assert_eq(h.hits[1].start, second.length() + 2)
  assert_eq(h.hits[2].end, second.length() * 2 + first.length() + 4)
  guard find_with_compounds("time-limited calibration", first) is Ok(w) else {
    fail("reversed")
  }
  assert_eq(w.hits.length(), 1)
}

///|
test "mixed dashes cannot justify changing a fixed sign, word, or paragraph" {
  let q = "long-term calibration"
  for
    line in [
      "longterm calibra-\ntion", "longterm cali-\nbra-\ntion", "long-\nterm cali-bra-\ntion",
      "long-\nterm calibra−\ntion", "long-\nterm calibra-\n\ntion", "long-\nterm cali-\nBration",
      "long-\nterm cali-\nbration-2",
    ] {
    // A suffix outside the selection is intentionally not a word boundary.
    guard find_with_compounds(line, q) is Ok(v) else { fail("input") }
    if line.has_suffix("-2") {
      assert_eq(v.hits.length(), 1)
      assert_eq(v.hits[0].end, line.length() - 2)
    } else {
      assert_true(v.hits.is_empty())
    }
  }
  for
    pair in [
      ("re-cover long-\nterm estima-\ntion", "recover long-term estimation"),
      ("re-cover long-term estimation", "recover long-\nterm estima-\ntion"),
      ("3-4 long-\nterm estima-\ntion", "34 long-term estimation"),
      ("3−4 long-\nterm estima-\ntion", "3-4 long-term estimation"),
      ("x-\ny long-\nterm estima-\ntion", "xy long-term estimation"),
      ("long-\nterm cali-\nbration", "long-term calibra-tion"),
    ] {
    let (page, query) = pair
    guard find_with_compounds(page, query) is Ok(v) else { fail("input") }
    assert_true(v.hits.is_empty())
  }
}

///|
test "mixed hints return the two side lengths and reject bad break maps" {
  let raw = "bb long-termcalibra-tion cc"
  let q = "long-termcalibration"
  let cuts : FixedArray[Int32] = [7, 19]
  let out = locate_mixed(raw, cuts, q, [], "bb ", " cc")
  assert_eq(out, [3, 24, 3, 3, 1])
  let cases : Array[FixedArray[Int32]] = [
    [7, 7],
    [19, 7],
    [7, -2],
    [7, 18],
    [7, 349],
  ]
  for bad in cases {
    assert_eq(locate_mixed(raw, bad, q, [], "", "").length(), 0)
  }
  assert_eq(locate_mixed(raw, cuts, q, [0], "", "").length(), 0)
  assert_eq(locate_mixed(raw, cuts, q, [], "", "").length(), 5)
  assert_eq(
    locate_mixed(raw, cuts, "long-termcalibra�ion", [], "", "").length(),
    0,
  )
}

///|
test "a run of earlier incompatible matches cannot mask a valid later one" {
  let bad = "time-limi-ted ca-libration. "
  let only = "time-\nlimited cali-\nbration"
  let repeated = StringBuilder()
  for _ in 0..<120 {
    repeated.write_string(bad)
  }
  let prefix = repeated.to_string()
  for _ in 0..<90 {
    repeated.write_string(only)
    repeated.write_char(' ')
  }
  guard find_with_compounds(
      repeated.to_string(),
      "time-limited calibration",
      limit=3,
    )
    is Ok(v) else {
    fail("long page")
  }
  assert_true(v.truncated)
  assert_eq(v.hits.length(), 3)
  assert_eq(v.hits[0].start, prefix.length())
  assert_eq(v.hits[2].end, prefix.length() + 3 * only.length() + 2)
}
