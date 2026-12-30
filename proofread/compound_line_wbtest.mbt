///|
test "a new line can cut off the first part of a literal compound" {
  let line = compound_line("re-opening", "re-\nopening").unwrap()
  assert_eq(line.head, "re-")
  assert_eq(line.tail, "opening")
  assert_eq(line.display(), ("re-opening", "re-↵opening"))
  assert_true(line.selects_tail("opening"))
  assert_false(line.selects_tail("opening "))
  assert_false(line.selects_tail("Opening"))
  let other = compound_line("East‐\nWest", "East‐West").unwrap()
  assert_eq(other.display(), ("East‐↵West", "East‐West"))
  assert_false(other.selects_tail("West"))
}

///|
test "one line break is the only allowed change" {
  for
    text in [
      "re-new", "renew", "re- new", "re-\nNew", "re-\n new", "re-\n\nnew", "re‐\nnew",
      "re−\nnew", "re-\r\nnew", "re-\nnew.", "re-\nnew\u{200d}",
    ] {
    assert_true(compound_line("re-new", text) is None)
    assert_true(compound_line(text, "re-new") is None)
  }
  for
    (first, second) in [
      ("ab", "c"),
      ("a", "bc"),
      ("10", "20"),
      ("A1", "BC"),
      ("co", "op-run"),
      ("甲甲", "乙乙"),
      ("xx\n", "yy"),
      ("xx", "yy!"),
      ("abcdefghijklmnopqrstuvwxyz", "yy"),
      ("yy", "abcdefghijklmnopqrstuvwxyz"),
    ] {
    let old = first + "-" + second
    let new = first + "-\n" + second
    assert_true(compound_line(old, new) is None)
    assert_true(compound_line(new, old) is None)
  }
}

///|
test "literal whole-word displays are reversible across the supported length range" {
  let block = "abcdefghijklmnopqrstuvwx"
  for n in 2..<=24 {
    for m in 2..<=24 {
      for mark in ["-", "‐"] {
        let prefix = block[:n].to_owned() + mark
        let tail = block[:m].to_owned()
        let first = prefix + tail
        let last = prefix + "\n" + tail
        let a = compound_line(first, last).unwrap()
        let b = compound_line(last, first).unwrap()
        let (p, q) = a.display()
        assert_eq((q, p), b.display())
        assert_eq(p, first)
        assert_true(a.selects_tail(tail))
        assert_false(b.selects_tail(tail))
      }
    }
  }
}
