///|
test "allow a short selection only with a long common block" {
  let l = "The observers recorded the crossing time at the first station. The wind vane was then placed between the two samples on "
  let r = " near the water. A second reader wrote down the value with a pen before moving to the other recording station across the bay."
  let word = "May"
  assert_true(@continuity.passage(l, word, r, l, word, r) is Extended)
  for s in ["M", "a", "12.5", "34%", "10-", ""] {
    assert_true(@continuity.passage(l, s, r, l, s, r) is Uncertain)
  }
  assert_true(@continuity.passage(l, word, r, l + "not ", word, r) is Uncertain)
  assert_true(
    @continuity.passage(l, word, r, l, word, " not " + r) is Uncertain,
  )
  assert_true(@continuity.passage(l, word, r, "short", word, r) is Uncertain)
  assert_true(@continuity.passage(l, word, r, l, word, "short") is Uncertain)
  assert_true(
    @continuity.passage(l, word, r, l, word, "near the water." + r) is Uncertain,
  )
}

///|
test "same literal mark at a different setting needs review" {
  let l = "No single instrument could separate these signals. The glass plates were kept inside the wooden shelter next to the entrance of the inlet."
  let r = " Measurements were then repeated by different observers with the same instruments on the following morning, before any corrections."
  let x = "broad-band"
  assert_true(@continuity.passage(l, x, r, l, "broad- band", r) is Extended)
  for
    (a, b) in [
      ("broad- band", "broadband"),
      ("1.25 Hz", "12.5 Hz"),
      ("5.2 mm", "5.2mm"),
      ("p < 0.01", "p > 0.01"),
      ("test group", "testgroup"),
      ("gain", "pain"),
      ("east", "west"),
      ("sealed", "not sealed"),
      ("Site 1", "Site 2"),
      ("X- 1", "X-1"),
      ("an earlier sample", "anearlier sample"),
      ("capped", "CappeD"),
      ("instrument", "instr\u{202e}ument"),
      ("T- cell", "T-cell"),
    ] {
    assert_true(@continuity.passage(l, a, r, l, b, r) is Uncertain)
  }
}

///|
test "two contexts and punctuation do not collapse into the mark" {
  let l = "水位记录取自三座固定测站，每天清晨和傍晚分别核对两次。复查时，现场记录员需要同时查看底稿和器材的刻度标志，注意风向以及观测地点的变化。此处描述的是初次测量时的"
  let r = "，只供后续核对使用。观察员随后返回同一地点，使用相同的仪器完成第二轮记录，核实每个数字并说明误差的来源。不能把另一条河道的记录算作本次观测。"
  assert_true(
    @continuity.passage(l, "平均值", r, l, "平均值", r) is Bounded,
  )
  assert_true(
    @continuity.passage(l, "平均值", r, l, "中位数", r) is Uncertain,
  )
  assert_true(
    @continuity.passage(l, "平均值", r, l + "不符合", "平均值", r)
    is Uncertain,
  )
  assert_true(
    @continuity.passage(l, "平均值", r, l, "平均值", "。" + r)
    is Uncertain,
  )
}
