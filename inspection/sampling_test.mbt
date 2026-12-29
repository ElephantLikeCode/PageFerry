///|
test "a short last batch does not resample a confirmed or withdrawn annotation" {
  let run = @inspection.Inspection::new(14).unwrap()
  assert_eq(run.next(), None)
  assert_true(run.draw(FixedArray::make(12, 0)))
  let marked : Map[Int32, Bool] = Map([])
  for i in 0..<12 {
    let id = run.next().unwrap()
    assert_eq(id, i)
    assert_false(marked.contains(id))
    marked[id] = true
    assert_true(run.record(id, if i % 3 == 1 { Returned } else { Confirmed }))
    assert_false(run.record(id, Confirmed))
    assert_true(run.expects(id, i % 3 != 1))
  }
  assert_eq(run.next(), None)
  assert_eq(run.progress().returned, 4)
  assert_eq(run.progress().batch_returned, 4)
  assert_true(run.draw([1, 0]))
  assert_eq(run.progress().batch_size, 2)
  assert_eq(run.progress().batch_returned, 0)
  assert_eq(run.next(), Some(13))
  assert_true(run.record(13, Confirmed))
  assert_eq(run.next(), Some(12))
  assert_true(run.record(12, Returned))
  assert_false(run.draw([0]))
  let count = run.progress()
  assert_eq(count.returned, 5)
  assert_eq(count.confirmed, 9)
  assert_eq(count.drawn, 14)
  assert_eq(count.reviewed, 14)
}

///|
test "fresh entropy is needed when the source covers an incomplete residue class" {
  let normal = @inspection.Inspection::new(3, width=1).unwrap()
  let original = normal.progress()
  // 2^30 mod 3 is one. The upper endpoint is discarded.
  assert_false(normal.draw([-1, 1073741824, 1073741823]))
  assert_eq(normal.progress(), original)
  assert_true(normal.draw([1073741823, 2]))
  assert_eq(normal.next(), Some(2))
  assert_false(normal.record(2, Unseen))
  assert_false(normal.record(-1, Confirmed))
  assert_false(normal.record(3, Returned))
  assert_false(normal.draw([0]))
  assert_true(normal.record(2, Confirmed))
  assert_true(normal.draw([1]))
  // The first draw swapped row 0 into the final slot.
  assert_eq(normal.next(), Some(0))
}

///|
test "an interrupted draw leaves the same future shuffle as a clean draw" {
  let first = @inspection.Inspection::new(8, width=3).unwrap()
  let second = @inspection.Inspection::new(8, width=3).unwrap()
  assert_false(first.draw([7, 6]))
  for _ in 0..<3 {
    assert_true(first.draw([4, 5, 6]))
    assert_true(second.draw([4, 5, 6]))
    while first.next() is Some(row) {
      assert_eq(second.next(), Some(row))
      assert_true(first.record(row, Confirmed))
      assert_true(second.record(row, Confirmed))
      assert_false(first.expects(row, false))
    }
    assert_eq(first.progress(), second.progress())
  }
}

///|
test "enumerating the six draws on three items yields exactly the six permutations" {
  let seen : Map[Int32, Bool] = Map([])
  for i in 0..<3 {
    for j in 0..<2 {
      let s = @inspection.Inspection::new(3).unwrap()
      assert_true(s.draw([i, j, 0]))
      let mut key = 0
      while s.next() is Some(id) {
        key = key * 10 + id + 1
        assert_true(s.record(id, Confirmed))
      }
      assert_false(seen.contains(key))
      seen[key] = true
    }
  }
  assert_eq(seen.length(), 6)
  for key in [123, 132, 213, 231, 312, 321] {
    assert_true(seen.contains(key))
  }
}

///|
test "reports are closed aggregates and never a list of selections" {
  let s = @inspection.Inspection::new(3, width=2).unwrap()
  assert_true(s.draw([1, 0]))
  assert_true(s.record(1, Returned))
  let obj = s.report()
  guard obj is Object(fields) else { fail("object expected") }
  assert_eq(fields.length(), 6)
  for
    key in [
      "population", "drawn", "reviewed", "confirmed", "returned", "format",
    ] {
    assert_true(fields.contains(key))
  }
  assert_false(s.expects(1, true))
  assert_false(s.expects(-1, false))
  assert_false(s.expects(3, true))
  assert_true(s.expects(2, true))
}

///|
test "the population must fit the declared sampling unit" {
  assert_true(@inspection.Inspection::new(0) is None)
  assert_true(@inspection.Inspection::new(-1) is None)
  assert_true(@inspection.Inspection::new(200001) is None)
  assert_true(@inspection.Inspection::new(1, width=0) is None)
  assert_true(@inspection.Inspection::new(10, width=129) is None)
  let singleton = @inspection.Inspection::new(1).unwrap()
  assert_true(singleton.draw([13]))
  assert_true(singleton.record(0, Confirmed))
  assert_false(singleton.draw([0]))
}

///|
test "sampling without replacement gives a detection chance rather than a success rate" {
  assert_eq(@inspection.detection_probability(0, 0, 0), None)
  assert_eq(@inspection.detection_probability(3, 0, 4), None)
  assert_eq(@inspection.detection_probability(3, -1, 2), None)
  assert_eq(@inspection.detection_probability(3, 1, 0), Some(0.0))
  assert_eq(@inspection.detection_probability(310, 0, 12), Some(0.0))
  assert_eq(@inspection.detection_probability(5, 3, 3), Some(1.0))
  let one = @inspection.detection_probability(310, 1, 12).unwrap()
  assert_true((one - 12.0 / 310.0).abs() < 0.000000000001)
  let many = @inspection.detection_probability(10, 3, 2).unwrap()
  assert_true((many - (1.0 - 7.0 * 6.0 / 90.0)).abs() < 0.000000000001)
  assert_eq(@inspection.detection_probability(10, 2, 3), Some(many))
  let mut prior = 0.0
  for n in 1..<=100 {
    let v = @inspection.detection_probability(100, 5, n).unwrap()
    assert_true(v >= prior && v <= 1.0)
    prior = v
  }
}
