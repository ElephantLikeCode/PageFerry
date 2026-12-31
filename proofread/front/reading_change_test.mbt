///|
test "the old and revised words are both visible and keep sign and decimals" {
  let d = @front.excerpt_change(
    "within 2.05 days of being released.", "within -2.06 days of being released.",
    false,
  ).unwrap()
  assert_eq(d.original.marked, "2.05")
  assert_eq(d.revised.marked, "-2.06")
  let b = @front.excerpt_change(
    "reports were not completed before arrival", "reports were completed before arrival",
    true,
  ).unwrap()
  assert_eq(b.original.marked.trim().to_owned(), "not")
  assert_eq(b.revised.marked, "")
  let c = @front.excerpt_change(
    "结果上升了两个百分点。", "结果下降了两个百分点。", true,
  ).unwrap()
  assert_eq(c.original.marked, "上升")
  assert_eq(c.revised.marked, "下降")
  let u = @front.excerpt_change(
    "Two 🌘 reports arrived.", "Two 🌓 reports arrived.", false,
  ).unwrap()
  assert_eq(u.original.marked, "🌘")
  assert_eq(u.revised.marked, "🌓")
  assert_eq(@front.excerpt_change("two  lines", "two\nlines", true), None)
  assert_eq(@front.excerpt_change("two lines", "two\u{200b} lines", true), None)
}

///|
test "the version title must not hide a changed qualifier" {
  let a = make_front()
  let b = make_front(
    name="The revised inventory of the East Basin",
    suffix="during two nights. The team followed the channel from the outer pier to the quay and returned to the glass house at sunset.",
  )
  let t = @front.review_edits(a, b, unique=true).unwrap()
  assert_true(t.title is Some(_))
  assert_true(t.later is Some(_))
  assert_true(t.earlier is None)
  assert_eq(t.quote, "the flood gate remained closed")
  assert_eq(@front.review_edits(a, b, unique=false), None)
  assert_eq(@front.review_edits(a, a, unique=true), None)
  assert_eq(
    @front.review_edits(
      a,
      make_front(change="the river gate remained closed"),
      unique=true,
    ),
    None,
  )
  assert_eq(
    @front.review_edits(
      a,
      make_front(stamp="https://doi.org/10.99001/harbour.other02"),
      unique=true,
    ),
    None,
  )
  assert_eq(@front.review_title(a, b, unique=true), None)
}

///|
test "two changes near the selection are shown separately" {
  let a = make_front()
  let b = make_front(
    prefix="The latest catalogue places the marked entry inside a separate cabinet away from the shelves used for new loans.",
    suffix="for only one day. The team followed the channel from the outer pier to the quay and returned to the glass house at sunset.",
  )
  let t = @front.review_edits(a, b, unique=true).unwrap()
  assert_eq(t.earlier.unwrap().original.marked, "earlier")
  assert_eq(t.earlier.unwrap().revised.marked, "new")
  assert_true(t.later is Some(_))
  assert_true(t.title is None)
  assert_eq(@front.check(a, b), None)
}
