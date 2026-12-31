///|
fn earlier() -> String {
  "Each curator checked the tide table before lending the glass to the next visitor. The note in the margin reminds the conservator to inspect the "
}

///|
fn later() -> String {
  " under a separate microscope before storing it in the drawer. Their next visit is scheduled for the morning of the last Saturday in October."
}

///|
fn make_sample(
  word : String,
  pre~ : String = earlier(),
  post~ : String = later(),
  extra~ : String = "",
) -> (@anchors.Book, @anchors.Range) {
  let raw : FixedArray[String] = [pre + word + post, extra]
  let book = @anchors.Book::new(raw).unwrap()
  (book, { page: 0, start: pre.length(), end: pre.length() + word.length(), })
}

///|
test "both directions preserve the literal dash and the raw positions" {
  let (old, x) = make_sample("silver-\ncoated", extra="The silver-coated plate")
  let (fresh, y) = make_sample("silver-coated")
  let result = @anchors.check(old, x, fresh, y).unwrap()
  assert_true(result.also_inline)
  assert_true(result.before >= 96 && result.after >= 96)
  assert_eq(@anchors.check(fresh, y, old, x), Some(result))
  let (missing, m) = make_sample("silver-\ncoated")
  assert_false(@anchors.check(missing, m, fresh, y).unwrap().also_inline)
  let (spare, z) = make_sample(
    "silver-\ncoated",
    extra="my-silver-coated-camera",
  )
  assert_false(@anchors.check(spare, z, fresh, y).unwrap().also_inline)
}

///|
test "a second anchor is a conflict on either side even on a different page" {
  let (old, x) = make_sample("silver-\ncoated")
  let (next, y) = make_sample("silver-coated")
  for
    fragment in [
      earlier(),
      later(),
      earlier() + "other" + later(),
      earlier().to_upper(),
    ] {
    let (d, w) = make_sample("silver-coated", extra=fragment)
    assert_eq(@anchors.check(old, x, d, w), None)
    let (s, m) = make_sample("silver-\ncoated", extra=fragment)
    assert_eq(@anchors.check(s, m, next, y), None)
  }
  let left = earlier()
  let split = left.length() - 16
  let across = @anchors.Book::new([
    earlier() + "silver-coated" + later(),
    left[:split].to_owned(),
    left[split:].to_owned(),
  ]).unwrap()
  assert_eq(@anchors.check(old, x, across, y), None)
}

///|
test "abstain on a shortened word, a solid spelling or a changed dash" {
  let (old, x) = make_sample("silver-\ncoated")
  for
    text in [
      "silvercoated", "silver coated", "silver‐coated", "silver−coated", "silver-Coated",
      "coated", "silver-\ncoated", "silver-\r\ncoated", "silver--coated", "silver- coated",
    ] {
    let (b, y) = make_sample(text)
    assert_eq(@anchors.check(old, x, b, y), None)
  }
  for extra in ["elsewhere Silvercoated.", "SILVERCOATED"] {
    let (b, y) = make_sample("silver-coated", extra~)
    assert_eq(@anchors.check(old, x, b, y), None)
  }
  for attach in ["-", "−", "1", "_", "界", "\u{200d}"] {
    let (b, y) = make_sample("silver-coated", pre=earlier() + attach)
    assert_eq(@anchors.check(old, x, b, y), None)
    let (c, z) = make_sample("silver-coated", post=attach + later())
    assert_eq(@anchors.check(old, x, c, z), None)
  }
}

///|
test "spaces wrap but words, negatives, symbols and readings cannot change" {
  let pre = earlier() + "a part of the claim rests on the "
  let post = " with the gauge set to 12 cm." + later()
  let (a, x) = make_sample("metal-\nbacked", pre~, post~)
  let (same, y) = make_sample(
    "metal-backed",
    pre=earlier() + "a   part of the\nclaim rests on the ",
    post~,
  )
  assert_true(@anchors.check(a, x, same, y) is Some(_))
  for
    t in [
      "apart of the claim rests on the ", "a part of the claim rests not on the ",
      "a part of the claim rests on the: ", "a part of the claim rests on\u{202e} the ",
    ] {
    let (b, z) = make_sample("metal-backed", pre=earlier() + t, post~)
    assert_eq(@anchors.check(a, x, b, z), None)
  }
  for s in ["18 cm.", "12 mm.", "12 cm?", "12\u{200b} cm."] {
    let (b, z) = make_sample(
      "metal-backed",
      pre~,
      post=" with the gauge set to " + s + later(),
    )
    assert_eq(@anchors.check(a, x, b, z), None)
  }
}

///|
test "fail closed on an invalid range, a missing flank or an exhausted budget" {
  let (a, x) = make_sample("silver-coated")
  let (b, y) = make_sample("silver-\ncoated")
  assert_true(@anchors.Book::new([]) is None)
  assert_true(@anchors.Book::new([""]) is None)
  assert_true(@anchors.Book::new(["text"], budget=3) is None)
  assert_true(@anchors.Book::new(FixedArray::make(1201, "x")) is None)
  for
    r in [
      { ..x, page: -1, },
      { ..x, start: -1, },
      { ..x, end: 99999, },
      { ..x, page: 2, },
      { ..x, end: x.start, },
    ] {
    assert_eq(@anchors.check(a, r, b, y), None)
  }
  let (bad, t) = make_sample("silver-coated", pre="very short ")
  assert_eq(@anchors.check(b, y, bad, t), None)
  let text = earlier() + "silver-coated" + later()
  let constrained = @anchors.Book::new([text], budget=text.length()).unwrap()
  assert_eq(@anchors.check(constrained, x, b, y), None)
  let fields : FixedArray[String] = [text]
  let snapshot = @anchors.Book::new(fields).unwrap()
  fields[0] = "An unrelated string"
  assert_true(@anchors.check(snapshot, x, b, y) is Some(_))
}

///|
test "accented prose and earlier emoji do not renumber UTF-16 spans" {
  let prefix = "📓 le récit\n" + earlier()
  let (a, x) = make_sample("Silver‐\ncoated", pre=prefix)
  let (b, y) = make_sample("Silver‐coated", pre=prefix)
  assert_true(@anchors.check(a, x, b, y) is Some(_))
  assert_eq(@anchors.check(a, { ..x, start: x.start - 1, }, b, y), None)
}

///|
test "spaced words are a conflict in either edition even across a line wrap" {
  let (s, x) = make_sample("silver-\ncoated")
  let (d, y) = make_sample("silver-coated")
  for
    t in [
      "A SILVER coated dish.", "silver\ncoated", "silver \n  coated", "silver\tcoated",
      "silver\u{a0}coated.",
    ] {
    let (a, i) = make_sample("silver-\ncoated", extra=t)
    let (b, j) = make_sample("silver-coated", extra=t)
    assert_eq(@anchors.check(a, i, d, y), None)
    assert_eq(@anchors.check(s, x, b, j), None)
  }
  for
    t in [
      "A nonsilver coated dish.", "silver coatedness", "silver coating", "silver, coated",
      "silver: coated",
    ] {
    let (a, i) = make_sample("silver-\ncoated", extra=t)
    assert_true(@anchors.check(a, i, d, y) is Some(_))
  }
}
