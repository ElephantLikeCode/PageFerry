///|
fn make_front(
  prefix~ : String = "The latest catalogue places the marked entry inside a separate cabinet away from the shelves used for earlier loans.",
  stamp~ : String = "https://doi.org/10.99001/harbour.anonymous01",
  name~ : String = "A new inventory of the East Basin",
  subtitle~ : String = "Notes on the survey of the harbour",
  heading~ : String = "Abstract",
  change~ : String = "the flood gate remained closed",
  suffix~ : String = "during the night. The team followed the channel from the outer pier to the quay and returned to the glass house at sunset.",
  next_line~ : String = "See the list of accessions for further notes.",
  box~ : Bool = false,
  side~ : Bool = false,
  step~ : Bool = false,
) -> @front.Cover {
  let rows : Array[@front.Row] = []
  let mut raw = ""
  let add = fn(t : String, x : Double, y : Double, h : Double) {
    rows.push({
      first: raw.length(),
      left: x,
      base: y,
      size: h,
      right: 504.0,
      clean: true,
    })
    raw += t + "\n"
  }
  add("Field notes  ·  " + stamp, 38.0, 13.0, 8.0)
  add("1 of 16", 470.0, 13.0, 8.0)
  add(name, 80.0, 720.0, 22.0)
  add(subtitle, 80.0, 695.0, 22.0)
  add("Harbour Museum", 80.0, 664.0, 9.0)
  if box {
    add("Editor's note", 82.0, 622.0, 10.0)
    add("This edition also includes a revised chart.", 82.0, 606.0, 9.0)
  }
  let h = if box { 560.0 } else { 620.0 }
  add(heading, 80.0, h, 15.0)
  add(prefix, 80.0, h - 24.0, 9.0)
  let clue = "The conservator verified that "
  let start = raw.length() + clue.length()
  let end = start + change.length()
  add(
    clue + change + " " + suffix,
    if side {
      31.0
    } else {
      80.0
    },
    h - 37.0,
    9.0,
  )
  add(next_line, 80.0, h - 50.0, if step { 16.0 } else { 9.0 })
  add("Two additional observers saw the same thing.", 80.0, h - 63.0, 9.0)
  { raw, rows, foot: [stamp, stamp, stamp], start, end, }
}

///|
test "an inserted editor's note may move an intact abstract" {
  let a = make_front()
  let b = make_front(box=true)
  let v = @front.check(a, b).unwrap()
  assert_true(v.before >= 64 && v.after >= 64)
  assert_eq(@front.check(a, b), @front.check(b, a))
}

///|
test "a shared stamp does not override a title, heading or claim" {
  let orig = make_front()
  for
    other in [
      make_front(name="A new inventory of the West Basin"),
      make_front(heading="Assessment"),
      make_front(subtitle="Notes on the survey of the station"),
      make_front(change="the flood gate remained open"),
      make_front(side=true),
      make_front(step=true),
      make_front(
        suffix="during the day. The team followed the channel from the outer pier to the quay and returned to the glass house at sunset.",
      ),
      make_front(prefix="This is too short."),
    ] {
    assert_eq(@front.check(orig, other), None)
  }
}

///|
test "only printed edition slots of a recognised identifier may vary" {
  let old = make_front(stamp="https://doi.org/10.7554/eLife.123456.1")
  let new = make_front(stamp="https://doi.org/10.7554/eLife.123456.2", box=true)
  assert_true(@front.check(old, new) is Some(_))
  assert_eq(@front.check(new, old), None)
  for
    other in [
      make_front(stamp="https://doi.org/10.7554/eLife.123457.2"),
      make_front(stamp="https://doi.org/10.7554/eLife.123456.2x"),
      make_front(stamp="https://doi.org/10.7554/eLife.123456.02"),
      make_front(stamp="https://doi.org/10.7554/eLife.123456.3.2"),
      make_front(stamp="https://doi.org/10.7554/eLife.123456.3#"),
      make_front(stamp="https://doi.org/10.7554/eLife.123456.4?"),
    ] {
    assert_eq(@front.check(old, other), None)
  }
  let a = make_front(stamp="https://doi.org/10.99001/fog.1")
  let b = make_front(stamp="https://doi.org/10.99001/fog.2")
  assert_eq(@front.check(a, b), None)
}

///|
test "broken geometry and incomplete stamps are not evidence" {
  let a = make_front()
  let b = make_front()
  for
    bad in [
      { ..b, foot: [b.foot[0], b.foot[1], ""], },
      { ..b, foot: [], },
      { ..b, rows: [], },
      { ..b, raw: "", },
      { ..b, start: -2, },
      { ..b, end: 9999999, },
      { ..b, start: b.end, },
      { ..b, start: b.start - 1, },
    ] {
    assert_eq(@front.check(a, bad), None)
  }
  b.rows[2] = { ..b.rows[2], clean: false, }
  assert_eq(@front.check(a, b), None)
  let c = make_front()
  c.rows[2] = { ..c.rows[2], first: -32, }
  assert_eq(@front.check(a, c), None)
}

///|
test "control codes and changed clause cannot disappear behind folding" {
  let a = make_front()
  assert_eq(
    @front.check(a, make_front(change="the flood gate\u{200B} remained closed")),
    None,
  )
  assert_eq(
    @front.check(a, make_front(change="the floodgate remained closed")),
    None,
  )
  assert_eq(
    @front.check(a, make_front(change="the flood gate remained CLOSED")),
    None,
  )
  let x = " in the storage room where the report described the journey of the red ship from the southern tip of the narrow peninsula to the port"
  let b = make_front(suffix=x + " before landing.")
  let c = make_front(suffix=x + " after landing.")
  assert_eq(@front.check(b, c), None)
}

///|
test "affirmative warnings apply even to an older matching path" {
  let a = make_front()
  assert_eq(@front.caution(a, make_front(box=true)), None)
  assert_eq(@front.caution(a, make_front(heading="Other")), None)
  assert_eq(
    @front.caution(a, make_front(box=true), new_copy=true),
    Some(@front.Repeated),
  )
  assert_eq(
    @front.caution(a, make_front(name="A new inventory of the West Basin")),
    Some(@front.Title),
  )
  assert_eq(
    @front.caution(
      a,
      make_front(suffix="during the night. The team returned at 3 am."),
    ),
    Some(@front.Nearby),
  )
  assert_eq(
    @front.caution(a, make_front(change="the floodgate remained closed")),
    Some(@front.Nearby),
  )
  let b = make_front(stamp="https://doi.org/10.99001/harbour.anonymous02")
  let mixed = { ..a, foot: [a.foot[0], a.foot[1], b.foot[0]], }
  assert_eq(@front.caution(a, b), Some(@front.Record))
  assert_eq(@front.caution(mixed, a), Some(@front.Record))
  assert_eq(@front.caution(a, mixed), Some(@front.Record))
  assert_eq(@front.check(mixed, a), None)
  assert_eq(@front.check(a, mixed), None)
  assert_eq(@front.caution(a, { ..b, foot: [], }), None)
}
