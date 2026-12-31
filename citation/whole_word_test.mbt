///|
test "a proposal can cover an ambiguous spelling without licensing a write" {
  let a = reflow_text("re-\ncover")
  let b = reflow_text("recover")
  let i = run_offset(a, "re-coverabout")
  let j = run_offset(b, "recoverabout")
  let l = map_for(a)
  let r = map_for(b)
  assert_true(l.word_span(i, i + 8, r) == Some((j, j + 7)))
  assert_false(
    l.paired_word(i, i + 8, r, j, j + 7, reflow_grid(a), reflow_grid(b)),
  )
  let changed = map_for(reflow_text("re-cover"))
  assert_true(l.word_span(i, i + 8, changed) == None)
  assert_true(r.word_span(j, j + 7, changed) == None)
}

///|
test "all internal cuts return the full original span or abstain" {
  let plain = "information"
  let s = reflow_text(plain)
  let base = map_for(s)
  let p = run_offset(s, "informationabout")
  for cut in 2..<(plain.length() - 1) {
    let split = plain[:cut].to_owned() + "-\n" + plain[cut:].to_owned()
    let t = reflow_text(split)
    let first = map_for(t)
    let q = run_offset(t, split.replace_all(old="\n", new="") + "about")
    assert_true(first.word_span(q, q + 12, base) == Some((p, p + 11)))
    assert_true(base.word_span(p, p + 11, first) == Some((q, q + 12)))
    for offset in 1..<11 {
      assert_true(first.word_span(q + offset, q + 12, base) == None)
      assert_true(first.word_span(q, q + offset, base) == None)
    }
  }
}

///|
test "changed punctuation, a clipped cluster and low search budgets" {
  let a = reflow_text("information")
  let b = reflow_text("infor-\nmation")
  let i = run_offset(a, "informationabout")
  let j = run_offset(b, "infor-mationabout")
  let full = map_for(a)
  let split = map_for(b)
  let block = @citation.SpellingBook::new([b], budget=b.length()).unwrap()
  assert_eq(full.word_page(i, i + 11, block), None)
  for
    bad in [
      a.replace_all(old="same ", new="same: "),
      reflow_text("infor–\nmation"),
      reflow_text("infor-\nmations"),
      reflow_text("Informa-\ntion"),
      reflow_text("infor-\nmati\u{043e}n"),
    ] {
    assert_true(split.word_span(j, j + 12, map_for(bad)) == None)
  }
  for interval in [(-1, 7), (i, i), (i + 3, i + 1), (i, i + 900)] {
    assert_true(full.word_span(interval.0, interval.1, split) == None)
  }
}
