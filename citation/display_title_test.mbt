///|
fn title_block(
  label : String,
  height~ : Double = 19.0,
) -> (@citation.PrintedPage, FixedArray[Double]) {
  let raw = "2 of 4\nCOASTAL LOG\n" +
    label +
    "\nA few words follow this title.\nMore of the entry below the title."
  let offsets = []
  let search = StringBuilder()
  let lines = []
  let mut start = true
  for i in 0..<raw.length() {
    if raw[i] == '\n' {
      start = true
    } else if raw[i] != ' ' {
      if start {
        lines.push(offsets.length())
        start = false
      }
      offsets.push(i)
      search.write_string(raw[i:i + 1].to_owned())
    }
  }
  let count = offsets.length()
  let g = FixedArray::make(8 * count, 0.0)
  offsets.push(raw.length())
  for i in 0..<count {
    let title = i >= lines[2] && i < lines[3]
    g[i * 8 + 5] = if title { height } else { 10.0 }
    g[i * 8 + 1] = if title { 140.0 } else { 100.0 }
  }
  let p = @citation.PrintedPage::from_layout(
    search.to_string(),
    raw,
    FixedArray::makei(offsets.length(), i => offsets[i]),
    FixedArray::makei(lines.length(), i => lines[i]),
  ).unwrap()
  (p, g)
}

///|
test "a running head cannot hide title changes in a numbered handout" {
  let (p, g) = title_block("Copying the log")
  let (q, h) = title_block("Keeping the log")
  assert_true(p.same_display_titles(49, p, 49, g, g))
  assert_false(p.same_display_titles(49, q, 49, g, h))
  assert_false(p.same_display_titles(-1, q, 49, g, h))
  assert_false(p.same_display_titles(49, q, 88, g, h))
  assert_false(p.same_display_titles(49, p, 49, [], g))
  // A title not yet reached cannot own a preceding highlight.
  assert_true(p.same_display_titles(2, q, 2, g, h))
  let (r, a) = title_block("copying the log", height=10.0)
  let (s, b) = title_block("keeping the log", height=10.0)
  assert_false(r.same_display_titles(49, s, 49, a, b))
  let (t, u) = title_block("重新检查记录", height=10.0)
  let (v, w) = title_block("已归档的记录", height=10.0)
  assert_false(t.same_display_titles(49, v, 49, u, w))
  u[5] = 1.0e120
  assert_false(t.same_display_titles(49, t, 49, u, u))
}
