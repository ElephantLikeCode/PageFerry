///|
test "a missing destination does not cancel a whole export" {
  let old =
    #|{"action":"","by_rule":false,"source":{"first":41,"last":-1,"text":"ID"},"visual":false,"original":false,"reason":"","changed":[],"witness":[]}
  let sample =
    #|{"action":"keep","by_rule":true,"source":{"first":1,"last":-1,"text":"old"},"target":{"first":2,"last":-1,"text":"new"},"visual":false,"original":true,"reason":"folio_sequence","changed":[],"witness":[]}
  let rows = Array::make(360, sample)
  for i in 0..<32 {
    rows[i] = old
  }
  let md = report("[" + rows.join(",") + "]")
  assert_true(
    md.contains("待核对 32 条，确认保留 0 条，自动迁移 328 条"),
  )
  assert_true(md.contains("### 32 · 旧版第 42 页 · 未定位"))
  assert_true(md.contains("### 360 · 旧版第 2 页 → 新版第 3 页"))
  assert_true(md.contains("连续五页"))
  assert_eq(report("[{}]"), "")
}

///|
test "a manual change detaches headings and evidence, skipped text stays private" {
  let manual =
    #|{"action":"keep","by_rule":false,"source":{"first":0,"last":-1,"text":"x"},"target":{"first":4,"last":-1,"text":"y"},"visual":false,"original":false,"reason":"folio_print","changed":["old","new"],"witness":["one","two"]}
  let skip =
    #|{"action":"skip","by_rule":false,"source":{"first":1,"last":-1,"text":"sensitive"},"visual":false,"original":false,"reason":"","changed":[],"witness":[]}
  let text = report("[" + manual + "," + skip + "]")
  assert_true(
    text.contains("确认保留 1 条，自动迁移 0 条，已跳过 1 条"),
  )
  assert_false(text.contains("页首"))
  assert_false(text.contains("sensitive"))
}
