///|
test "leaf order cannot resolve absent, repeated or isolated records" {
  let old = ["a", "b", "c", "d"]
  let new = ["a", "b", "", "x", "c", "d"]
  assert_eq(inserted_leaves(old, new), [0, 1, 4, 5])
  assert_eq(inserted_leaves(old, ["x", "a", "b", "c", "d"]), [1, 2, 3, 4])
  assert_eq(inserted_leaves(old, ["a", "b", "c", "x", "d"]), [0, 1, 2, -1])
  assert_eq(inserted_leaves(old, old), [])
  assert_eq(inserted_leaves(["a", "a", "c", "d"], new), [])
  assert_eq(inserted_leaves(["a", "", "c", "d"], new), [])
  assert_eq(inserted_leaves(old, ["a", "b", "c", "d", "a"]), [])
  assert_eq(inserted_leaves(old, ["a", "b", "z", "d", "z"]), [])
  assert_eq(inserted_leaves(old, ["a", "b", "d", "c", "e"]), [])
  assert_eq(inserted_leaves(["a", "b"], new), [])
  assert_eq(inserted_leaves(old, Array::make(3501, "a")), [])
}
