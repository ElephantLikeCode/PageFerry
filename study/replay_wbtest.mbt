///|
test "readback is keyed by note, not by method order or array order" {
  let json =
    #|[
    #| {"id":"a/case-0001","pair":"a","kind":"unknown","method":"gamma_plain","positive":false,"result":"defer","near":false},
    #| {"id":"a/case-0002","pair":"a","kind":"printed","method":"gamma","positive":true,"result":"partial","near":true},
    #| {"id":"a/case-0002","pair":"a","kind":"printed","method":"gamma_all","positive":true,"result":"exact","near":true},
    #| {"id":"a/case-0001","pair":"a","kind":"unknown","method":"gamma","positive":false,"result":"unsafe","near":false},
    #| {"id":"a/case-0001","pair":"a","kind":"unknown","method":"gamma_all","positive":false,"result":"placed_unknown","near":false},
    #| {"id":"a/case-0002","pair":"a","kind":"printed","method":"gamma_plain","positive":true,"result":"defer","near":false}
    #|]
  let data = pack_rows("a", "gamma", json)
  assert_true(data.contains("\"kinds\":\"UP\""))
  assert_true(data.contains("\"automatic\":\"?P\""))
  assert_true(data.contains("\"alternative\":\"..\""))
  assert_true(data.contains("\"all_suggestions\":\"?=\""))
  for
    (a, b) in [
      ("gamma_plain", "gamma"),
      ("0002", "0003"),
      ("0001", "01"),
      ("0001", "0002"),
      ("unsafe", "exact"),
      ("unknown", "veto"),
      ("gamma_all", "gamma_top"),
      ("printed", "unknown"),
    ] {
    assert_eq(pack_rows("a", "gamma", json.replace_all(old=a, new=b)), "")
  }
  assert_eq(pack_rows("other", "gamma", json), "")
  assert_eq(pack_rows("a", "pfreadback", json), "")
  assert_eq(pack_rows("a", "gamma", "[]"), "")
  assert_eq(pack_rows("a", "gamma", "["), "")
}
