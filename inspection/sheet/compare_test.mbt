///|
fn extracts(s : String, part : @sheet.Passage) -> Array[String] {
  let out = []
  let mut pos = part.start
  for item in part.changes {
    let (l, r) = item
    if pos > l || r <= l || r > part.end || part.end > s.length() {
      return ["invalid range"]
    }
    out.push(s[l:r].to_owned())
    pos = r
  }
  out
}

///|
test "uneven clipping does not invent an editorial addition" {
  let x = "prefix earlier than the visible columns. The keeper checked the volume twice. For ex-\nample, the gate remained unlocked until "
  let y = "A different outer portion, no comparison. The keeper checked the volume twice. The gate remained unlocked until "
  let (a, b) = @sheet.compare(x, y, Before).unwrap()
  assert_true(a.anchored && b.anchored && a.start > 14 && b.start > 14)
  assert_eq(a.end, x.length())
  assert_eq(b.end, y.length())
  assert_eq(extracts(x, a), ["For", "ex-\nample", ",", "the"])
  assert_eq(extracts(y, b), ["The"])
}

///|
test "numbers and changed comparison remain visible, not the next sentence" {
  let x = " than 40 other editions preserved in the north room. Further discussion was deferred."
  let y = " over 48 other editions preserved in the north room. Other text in the new edition."
  let (a, b) = @sheet.compare(x, y, After).unwrap()
  assert_true(a.anchored && b.anchored)
  assert_true(x[:a.end].to_owned().has_suffix("room."))
  assert_eq(extracts(x, a), ["than", "40"])
  assert_eq(extracts(y, b), ["over", "48"])
}

///|
test "selected text retains original line endings, punctuation and UTF-16 positions" {
  let x = "✨🌅 prepa-\nrations for 2 boats 不早于七点。"
  let y = "✨🌅 preparations for 3 boats 不早于八点。"
  let (a, b) = @sheet.compare(x, y, Selected).unwrap()
  assert_eq((a.start, a.end), (0, x.length()))
  assert_eq((b.start, b.end), (0, y.length()))
  assert_eq(extracts(x, a), ["2", "七"])
  assert_eq(extracts(y, b), ["3", "八"])
  let (c, d) = @sheet.compare("re-sign", "resign", Selected).unwrap()
  assert_eq(extracts("re-sign", c), ["re", "-", "sign"])
  assert_eq(extracts("resign", d), ["resign"])
}

///|
test "short or unrelated margins have no certified changes" {
  for region in [@sheet.Before, @sheet.After] {
    let (a, b) = @sheet.compare(
      "a short sentence", "a separate sentence", region,
    ).unwrap()
    assert_true(!a.anchored && !b.anchored)
    assert_true(a.changes.is_empty() && b.changes.is_empty())
    let (u, v) = @sheet.compare("", "", region).unwrap()
    assert_eq((u.end, v.end), (0, 0))
  }
}

///|
test "a display clipped right at a marked line break keeps the original wrap" {
  let a = "under the printed heading the morning report was circulated as infor-\n"
  let b = "under the printed heading the morning report was circulated as infor"
  let (left, right) = @sheet.compare(a, b, Before).unwrap()
  assert_true(left.anchored && right.anchored)
  assert_eq(left.end, a.length())
  assert_true(left.changes.is_empty() && right.changes.is_empty())
}

///|
test "bound the word alignment even for non-Latin text without spaces" {
  let buffer = StringBuilder()
  for _ in 0..<192 {
    buffer.write_string("你好")
  }
  let s = buffer.to_string()
  let (a, b) = @sheet.compare(s, s, After).unwrap()
  assert_true(a.anchored && b.anchored)
  assert_true(a.changes.is_empty() && b.changes.is_empty())
  assert_true(@sheet.compare(s + "x", s, Before) is None)
  assert_true(@sheet.compare(s, s + "x", Selected) is None)
}
