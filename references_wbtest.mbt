///|
test "references move together across added and deleted entries" {
  let a = ["a", "b", "c", "d", "e", "f"]
  let b = ["a", "b", "extra", "c", "d", "f"]
  assert_eq(reference_neighbors(a, b), [0, 1, 3, 4, -1, -1])
  assert_eq(reference_neighbors(b, a), [0, 1, -1, 2, 3, -1])
  assert_eq(reference_neighbors(["a", "b"], ["a", "b"]), [-1, -1])
  assert_eq(reference_neighbors([], b), [])
}

///|
test "do not resolve missing, repeated or crossing references" {
  let a = ["a", "b", "c", "d", "e", "f"]
  assert_eq(reference_neighbors(a, ["a", "b", "d", "c", "e", "f"]), [
    0, 1, -1, -1, 4, 5,
  ])
  assert_eq(reference_neighbors(a, ["a", "b", "c", "d", "c", "e", "f"]), [
    0, 1, -1, -1, 5, 6,
  ])
  assert_eq(reference_neighbors(["a", "a", "b", "", "d", "e"], a), [
    -1, -1, -1, -1, 3, 4,
  ])
  assert_eq(reference_neighbors(a, ["f", "b", "c", "d", "e", "a"]), [
    -1, -1, -1, -1, -1, -1,
  ])
}

///|
// Exhaustive small inputs. Compare both directions with an independent
// quadratic test for unique pairs, crossings and local support.
test "reference consistency on small lists" {
  let keys = ["", "a", "b", "c", "d"]
  let all : Array[Array[String]] = []
  for k in 0..<625 {
    all.push([keys[k % 5], keys[k / 5 % 5], keys[k / 25 % 5], keys[k / 125]])
  }
  let ordered = ["a", "b", "c", "d"]
  for a in all {
    let loc = reference_neighbors(a, ordered)
    let rev = reference_neighbors(ordered, a)
    let ok : Array[Int32] = []
    let mut hits = 0
    for x in a {
      let mut j = -1
      for k, y in ordered {
        if x == y && a.iter().filter(z => x == z).count() == 1 {
          j = k
        }
      }
      if j >= 0 {
        hits += 1
      }
      ok.push(j)
    }
    let supported = fn(i : Int32) {
      let mut proved = ok[i] >= 0
      for k in 0..<4 {
        if ok[k] >= 0 && (i - k) * (ok[i] - ok[k]) < 0 {
          proved = false
        }
      }
      proved
    }
    for i in 0..<4 {
      let near = (i > 0 && supported(i - 1) && ok[i - 1] + 1 == ok[i]) ||
        (i < 3 && supported(i + 1) && ok[i + 1] == ok[i] + 1)
      let expected = if hits >= 3 && supported(i) && near { ok[i] } else { -1 }
      assert_eq(loc[i], expected)
      if loc[i] >= 0 {
        assert_eq(rev[loc[i]], i)
      }
    }
  }
}
