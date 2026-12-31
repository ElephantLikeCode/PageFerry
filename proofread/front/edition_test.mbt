///|
test "two printed titles are a question, never an automatic approval" {
  let a = make_front()
  let b = make_front(subtitle="The survey of the harbour in winter", box=true)
  assert_eq(@front.check(a, b), None)
  let got = @front.review_title(a, b, unique=true).unwrap()
  assert_eq(got.source, a.foot[0])
  assert_eq(got.target, b.foot[0])
  assert_true(got.before >= 64 && got.after >= 64)
  assert_true(got.original != got.revised)
  assert_eq(@front.review_title(a, b, unique=false), None)
  assert_eq(@front.review_title(a, make_front(), unique=true), None)
}

///|
test "a title edit cannot hide another change" {
  let a = make_front()
  let title = "The inventory of the East Basin revisited"
  let b = make_front(name=title)
  for
    other in [
      make_front(name=title, change="the gate never remained closed"),
      make_front(name=title, prefix="The weather changed completely."),
      make_front(
        name=title,
        suffix="at 3 am. Later, the team went north and returned on foot.",
      ),
      make_front(name=title, side=true),
      make_front(name=title, heading="Reply"),
      make_front(
        name=title,
        stamp="https://doi.org/10.99001/harbour.anonymous03",
      ),
      { ..b, foot: [b.foot[0], b.foot[1], ""], },
    ] {
    assert_eq(@front.review_title(a, other, unique=true), None)
  }
}

///|
test "a sentence must agree even beyond the immediate window" {
  let x = " during a trip which followed the old survey route from the northern edge of the marina to the lighthouse"
  let a = make_front(suffix=x + " in January.")
  let b = make_front(
    name="Observations from the museum inventory",
    suffix=x + " in October.",
  )
  assert_eq(@front.review_title(a, b, unique=true), None)
}

///|
test "a complete short edge is eligible only for human review" {
  let a = make_front(prefix="The first vessel returned at noon.")
  let b = make_front(
    prefix="The first vessel returned at noon.",
    subtitle="A new survey of the harbour",
  )
  let t = @front.review_title(a, b, unique=true).unwrap()
  assert_true(t.before >= 40 && t.before < 64 && t.after >= 64)
  assert_eq(@front.check(a, b), None)
  let other = make_front(
    prefix="A vessel. The first vessel returned at noon.",
    subtitle="A new survey of the harbour",
  )
  assert_eq(@front.review_title(a, other, unique=true), None)
  let c = make_front(prefix="Before.")
  let d = make_front(prefix="Before.", subtitle="A new survey of the harbour")
  assert_eq(@front.review_title(c, d, unique=true), None)
}

///|
test "printed eLife version numbers have a direction in the grouped view" {
  let a = make_front(stamp="https://doi.org/10.7554/eLife.123456.1")
  let b = make_front(
    stamp="https://doi.org/10.7554/eLife.123456.2",
    name="The inventory of the East Basin revisited",
  )
  assert_true(@front.review_title(a, b, unique=true) is Some(_))
  assert_eq(@front.review_title(b, a, unique=true), None)
}
