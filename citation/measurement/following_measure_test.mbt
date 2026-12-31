///|
test "the selected phrase is unchanged but the next reading is different" {
  let a = " wall. The difference was 12 cm between the gauges. Later text."
  let b = " wall.\nThe difference was 18 cm between the gauges. Other text."
  let found = @measurement.following_measure(a, b).unwrap()
  assert_eq(found.previous, "The difference was 12 cm between the gauges.")
  assert_eq(found.revised, "The difference was 18 cm between the gauges.")
  assert_eq(found.before, "12 cm")
  assert_eq(found.after, "18 cm")
  assert_eq(@measurement.following_measure(a, a), None)
}

///|
test "retain units, signs, decimals and scripts" {
  let a = @measurement.following_measure(
    "观测点。平均读数为−2.7厘米。", "观测点。平均读数为+3.1厘米。",
  ).unwrap()
  assert_eq(a.before, "−2.7厘米")
  assert_eq(a.after, "+3.1厘米")
  let b = @measurement.following_measure(
    ". A total of 6.0% changed.", ". A total of 6.5% changed.",
  ).unwrap()
  assert_eq(b.after, "6.5%")
  let c = @measurement.following_measure(
    " times. Result: 8\u{00a0}µm.", " times. Result: 10 µm.",
  ).unwrap()
  assert_eq(c.before, "8 µm")
}

///|
test "an unknown unit or an altered clause cannot certify a measurement" {
  for
    (a, b) in [
      ("wall. Result 3 in all.", "wall. Result 4 in all."),
      ("wall. Result 3 cm/s.", "wall. Result 4 cm/s."),
      ("wall. Result 3 cm.", "wall. Result 4 mm."),
      ("wall. Result 3 cm.", "window. Result 4 cm."),
      ("wall. Result 3 cm.", "wall. Maybe 4 cm."),
      ("wall. ID23 cm.", "wall. ID24 cm."),
      ("wall. Section 2.5.", "wall. Section 3.5."),
      ("wall. Result 3 cm", "wall. Result 4 cm"),
      ("wall. Starts 3 cm at 4 cm.", "wall. Starts 4 cm at 5 cm."),
      ("wall. Mass 4 500 mg.", "wall. Mass 4 800 mg."),
      ("wall. Mass - 2 mg.", "wall. Mass - 3 mg."),
      ("wall. Result 2\u{200b}kg.", "wall. Result 3\u{200b}kg."),
      ("wall 2 cm. Same label.", "wall 4 cm. Same label."),
      (
        "wall. The label is here. It reads 2 cm.", "wall. The label is here. It reads 3 cm.",
      ),
    ] {
    assert_eq(@measurement.following_measure(a, b), None)
  }
}
