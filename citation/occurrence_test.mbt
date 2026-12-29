///|
test "an overlapping repeat is not a unique location" {
  let key = "a".repeat(18)
  assert_true(@citation.PassageIndex::new([key]).classify(key) is Unique)
  assert_true(
    @citation.PassageIndex::new([key + "a"]).classify(key) is Repeated,
  )
  assert_true(@citation.PassageIndex::new([key, key]).classify(key) is Repeated)
  assert_true(
    @citation.PassageIndex::new(["a".repeat(12), "a".repeat(12)]).classify(key)
    is Absent,
  )
  let stars = "🌟".repeat(9)
  assert_true(
    @citation.PassageIndex::new([stars + "🌟"]).classify(stars) is Repeated,
  )
}

///|
test "bounded passage indexes remember verified hits after the budget runs out" {
  let key = "A small document on birds"
  let other = "A small document on reefs"
  let pages : FixedArray[String] = [key, other]
  let size = key.length() + other.length()
  let index = @citation.PassageIndex::new(pages, budget=size)
  pages[0] = other
  assert_true(index.classify("birds") is Unverified)
  assert_true(index.classify("a".repeat(1501)) is Unverified)
  assert_true(index.classify(key) is Unique)
  assert_true(index.classify(other) is Unverified)
  assert_true(index.classify(key) is Unique)
  let short = @citation.PassageIndex::new(pages, budget=size - 1)
  assert_true(short.classify(other) is Unverified)
}

///|
test "a missed search also consumes its share of work" {
  let doc = "A distant estuary and a harbour"
  let index = @citation.PassageIndex::new([doc], budget=doc.length())
  assert_true(index.classify("A distant estuary and a river") is Absent)
  assert_true(index.classify(doc) is Unverified)
  let many = @citation.PassageIndex::new([doc])
  for i in 0..<384 {
    assert_true(many.classify(doc + i.to_string()) is Absent)
  }
  assert_true(many.classify(doc) is Unverified)
  assert_true(many.classify(doc + "0") is Absent)
}
