///|
test "index the original UTF-16 page, including indentation and ligatures" {
  let page = "🌊 观测：calibra-\r\n  tion  ﬁeld\tstudy."
  guard find_on_page(page, "calibration ﬁeld study") is Ok(report) else {
    fail("no result")
  }
  assert_eq(report.hits.length(), 1)
  let m = report.hits[0]
  assert_eq(m.start, 6)
  assert_true(m.joined)
  assert_false(m.unknown_letter)
  assert_eq(page[m.start:m.end].to_owned(), "calibra-\r\n  tion  ﬁeld\tstudy")
}

///|
test "keep physical locations distinct, do not rank a joined form first" {
  let page = "calibration, calibra‐\ntion, calibration"
  guard find_on_page(page, "calibra-\ntion") is Ok(a) else { fail("no hits") }
  assert_eq(a.hits.length(), 3)
  assert_true(a.hits[0].joined)
  assert_true(a.hits[1].joined)
  assert_eq(a.hits[2].end, page.length())
  guard find_on_page(page, "calibration", limit=2) is Ok(b) else {
    fail("no hits")
  }
  assert_eq(b.hits.length(), 2)
  assert_true(b.truncated)
  assert_false(b.hits[0].joined)
  assert_true(b.hits[1].joined)
  assert_eq(page[b.hits[1].start:b.hits[1].end].to_owned(), "calibra‐\ntion")
}

///|
test "prefer a literal hit if both readings land on the same pixels" {
  let page = "calibra-\ntion"
  guard find_on_page(page, page, limit=1) is Ok(r) else { fail("no results") }
  assert_eq(r.hits.length(), 1)
  assert_false(r.hits[0].joined)
  assert_false(r.truncated)
}

///|
test "preserve a paragraph break, a compound, a sign and a year range" {
  for
    pair in [
      ("long-\n\nterm policy", "longterm policy"),
      ("round-trip tickets", "roundtrip tickets"),
      ("change−\npoint", "changepoint"),
      ("interval 2020-\n2025", "interval 20202025"),
      ("counter- balance", "counterbalance"),
      ("an un related result", "an unrelated result"),
      ("Name-\nSurname", "NameSurname"),
    ] {
    let (page, key) = pair
    guard find_on_page(page, key) is Ok(r) else {
      fail("unexpected input error")
    }
    assert_true(r.hits.is_empty())
    assert_false(r.truncated)
  }
}

///|
test "unknown letter stays visible, one small or damaged string cannot match" {
  let page = "The local calibration station recorded rainfall."
  let key = "The local cali�ration station recorded rainfall."
  guard find_on_page(page, key) is Ok(r) else { fail("rejected") }
  assert_eq(r.hits.length(), 1)
  assert_true(r.hits[0].unknown_letter)
  assert_eq(find_on_page(page, "calibra�ion"), Err(UnsafeText))
  assert_eq(find_on_page(page, "ordinary\u{2066}revision"), Err(UnsafeText))
  assert_eq(find_on_page(page, "revised\u{0000}date"), Err(UnsafeText))
  assert_eq(find_on_page(page, "  small  "), Err(BadQuoteLength))
  assert_eq(find_on_page(page, key, limit=0), Err(BadLimit))
  assert_eq(find_on_page(page, key, limit=81), Err(BadLimit))
}

///|
test "all lower-case cut positions reproject across line conventions" {
  let word = "reproducibility"
  for line in ["\r\n", "\n", "\r", " \n \t"] {
    for i in 2..<(word.length() - 1) {
      let split = word[:i].to_owned() + "-" + line + word[i:].to_owned()
      let page = "前🌊" + split + " current"
      guard find_on_page(page, word) is Ok(r) else { fail("cut not found") }
      assert_eq(r.hits.length(), 1)
      let mark = r.hits[0]
      assert_eq(page[mark.start:mark.end].to_owned(), split)
      assert_true(mark.joined)
      guard find_on_page(word, split) is Ok(t) else {
        fail("reverse not found")
      }
      assert_eq(t.hits.length(), 1)
      assert_true(t.hits[0].joined)
      assert_eq(t.hits[0].end, word.length())
    }
  }
}

///|
test "the cap is observable and keeps the earliest distinct positions" {
  let text = StringBuilder()
  for i in 0..<140 {
    text.write_string(
      if i % 2 == 0 {
        "calibra-\ntion "
      } else {
        "calibration "
      },
    )
  }
  let page = text.to_string()
  guard find_on_page(page, "calibration", limit=80) is Ok(r) else {
    fail("bad result")
  }
  assert_true(r.truncated)
  assert_eq(r.hits.length(), 80)
  for i, h in r.hits {
    assert_eq(h.joined, i % 2 == 0)
    assert_eq(h.start, i / 2 * 26 + i % 2 * 14)
  }
}

///|
test "bounded reads are explicit" {
  let text = StringBuilder()
  for _ in 0..<8193 {
    text.write_string("stor-\nage ")
  }
  assert_eq(find_on_page(text.to_string(), "storage test"), Err(TooManyBreaks))
  for _ in 0..<18000 {
    text.write_string("ordinary text ")
  }
  assert_eq(find_on_page(text.to_string(), "storage test"), Err(PageTooLong))
}
