///|
test "command accepts repeated pages and distinct context on both sides" {
  guard parse([
      "--before", "alpha", "--after", "beta", "--before", "gamma", "--prefix", "al",
      "--quote", "p", "--suffix", "ha", "--json",
    ])
    is Some(config) else {
    fail("valid options rejected")
  }
  assert_eq(config.before.length(), 2)
  assert_eq(config.after.length(), 1)
  assert_eq(config.before[1], "gamma")
  assert_true(config.json)
  assert_eq(config.prefix + config.exact + config.suffix, "alpha")
}

///|
test "never fall back to the demo after a partial or invalid request" {
  assert_true(parse(["--before", "only"]) is None)
  assert_true(parse(["--after", "other"]) is None)
  assert_true(parse(["--quote", "absent"]) is None)
  assert_true(parse(["--prefix", "abc"]) is None)
  assert_true(
    parse(["--before", "x", "--after", "y", "--quote", "x", "--quote", "z"])
    is None,
  )
  assert_true(parse(["--unknown"]) is None)
  assert_true(parse(["--json", "--json"]) is None)
  assert_true(parse(["--json"]) is Some(_))
  assert_true(parse([]) is Some(_))
}
