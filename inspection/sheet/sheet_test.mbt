///|
test "a malformed sheet cannot start" {
  for
    rows in (
      [[], [2, 2], [1, -1], [-1], [5, 2], [0, 1, 2, 3, 4, 5, 6, 7, 8]] :
      Array[FixedArray[Int32]]) {
    assert_true(@sheet.ProofSheet::new(rows) is None)
  }
}

///|
test "a late event, a back step, and another reader's changed list" {
  let ids : FixedArray[Int32] = [1, 3, 9]
  let sheet = @sheet.ProofSheet::new(ids).unwrap()
  ids[2] = 100
  assert_false(sheet.back())
  assert_false(sheet.choose(3, true))
  assert_true(sheet.choose(1, true))
  assert_false(sheet.choose(1, true))
  assert_eq(sheet.count(), 1)
  assert_true(sheet.back())
  assert_eq(sheet.count(), 0)
  assert_true(sheet.choose(1, false))
  assert_true(sheet.finish(ids) is None)
  assert_true(sheet.choose(3, true))
  assert_eq(sheet.current(), Some(9))
  assert_true(sheet.choose(9, true))
  assert_true(sheet.current() is None)
  assert_true(sheet.finish(ids) is None)
  assert_true(sheet.finish([1, 3, 9]) is None)
  assert_false(sheet.back())
}

///|
test "every subset round-trips, including zero approvals" {
  for len in 1..<=8 {
    let rows = FixedArray::makei(len, i => 7 * i)
    for mask in 0..<(1 << len) {
      let sheet = @sheet.ProofSheet::new(rows).unwrap()
      let yes = []
      for i, row in rows {
        assert_eq(sheet.current(), Some(row))
        assert_true(sheet.choice(i) is None)
        let mark = (mask & (1 << i)) != 0
        assert_true(sheet.choose(row, !mark))
        assert_true(sheet.back())
        assert_true(sheet.choose(row, mark))
        assert_eq(sheet.choice(i), Some(mark))
        if mark {
          yes.push(row)
        }
        assert_eq(sheet.count(), yes.length())
      }
      assert_true(sheet.choice(-1) is None)
      assert_true(sheet.choice(len) is None)
      let ids = sheet.finish(rows).unwrap()
      assert_true(sheet.choice(0) is None)
      assert_eq(ids.length(), yes.length())
      for i, id in ids {
        assert_eq(id, yes[i])
      }
      assert_true(sheet.finish(rows) is None)
      assert_false(sheet.choose(0, true))
      assert_false(sheet.back())
    }
  }
}

///|
test "every change to an unselected row cancels a full review" {
  for
    changed in (
      [[4, 12], [4, 7, 12], [4, 9, 12, 15], [4, 12, 9]] :
      Array[FixedArray[Int32]]) {
    let sheet = @sheet.ProofSheet::new([4, 9, 12]).unwrap()
    for id in [4, 9, 12] {
      assert_true(sheet.choose(id, id != 9))
    }
    assert_true(sheet.finish(changed) is None)
    assert_true(sheet.finish([4, 9, 12]) is None)
  }
}
