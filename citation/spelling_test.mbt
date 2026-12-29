///|
test "a hyphen and line feed are not independent evidence for a word" {
  let split = @citation.SpellingBook::new([
    "The conserv-\nation of manuscripts.",
  ]).unwrap()
  assert_false(split.attests("conserv", "ation"))
  let full = @citation.SpellingBook::new(["In conservation, this is common."]).unwrap()
  assert_true(full.attests("conserv", "ation"))
  assert_true(full.attests("conserv", "ation"))
  assert_false(full.attests("c", "onservation"))
  assert_false(full.attests("co", "nservation"))
  assert_false(full.attests("Conserv", "ation"))
  assert_false(full.attests("conserv-", "ation"))
  for
    other in [
      "conservationist", "nonconservation", "field_conservation", "conservation2",
      "conservation-friendly", "conservatioń", "古conservation", "新conservation项目",
    ] {
    assert_false(
      @citation.SpellingBook::new([other]).unwrap().attests("conserv", "ation"),
    )
  }
}

///|
test "an explicit compound vetoes a split word anywhere in either edition" {
  for separator in ["-", "‐", "‑", "−"] {
    let book = @citation.SpellingBook::new([
      "conservation",
      "Conserv" + separator + "ation",
    ]).unwrap()
    assert_false(book.attests("conserv", "ation"))
  }
  let labels = @citation.SpellingBook::new([
    "recover release unhappy reform contract",
  ]).unwrap()
  assert_false(labels.attests("re", "cover"))
  assert_false(labels.attests("re", "lease"))
  assert_false(labels.attests("un", "happy"))
  assert_false(labels.attests("re", "form"))
  assert_true(labels.attests("con", "tract"))
}

///|
test "work limits and the original snapshot control spelling evidence" {
  let pages : FixedArray[String] = ["conservation manuscript"]
  let original = @citation.SpellingBook::new(
    pages,
    budget=2 * pages[0].length(),
  ).unwrap()
  pages[0] = "Changed text"
  assert_true(original.attests("conserv", "ation"))
  assert_false(original.attests("manu", "script"))
  assert_true(original.attests("conserv", "ation"))
  assert_true(@citation.SpellingBook::new([], budget=20) is None)
  assert_true(@citation.SpellingBook::new([""], budget=10) is None)
  assert_true(@citation.SpellingBook::new(["abcdef"], budget=5) is None)
  assert_true(
    @citation.SpellingBook::new(FixedArray::make(1201, "body")) is None,
  )
}

///|
/// Letters have a 5 pt advance in the fixture. Newlines change the
/// baseline by 12 pt. Each line starts at 54 pt in the same column.
fn reflow_grid(raw : String) -> FixedArray[Double] {
  let values : Array[Double] = []
  let mut x = 54.0
  let mut y = 700.0
  for c in raw {
    if c == '\n' {
      y -= 12.0
      x = 54.0
    } else if c != ' ' {
      for v in [x, y, x + 5.0, y, 0.0, 10.0, 0.8, -0.2] {
        values.push(v)
      }
      x += 5.0
    }
  }
  FixedArray::makei(values.length(), i => values[i])
}

///|
fn trial_record(
  word : String,
  after~ : String = "accepted",
  tail~ : String = "",
) -> String {
  "The conservation team provided a detailed description of every item in the archive.\n" +
  "All measurements were recorded after the final examination by the regional curator.\n" +
  "The entries were then sorted by the year of the first printed edition of the work.\n" +
  "The copy contains a handwritten note in the margin.\n" +
  "Five experts in the practice of " +
  word +
  " agreed to preserve the cover.\n" +
  "They " +
  after +
  " the conclusions drawn from the earlier inspection of the original binding.\n" +
  "The remaining material is now held in the central reading room of the museum.\n" +
  "The library staff produced a separate list of all handwritten descriptions." +
  tail
}

///|
fn trial_link(
  a : String,
  b : String,
  grid? : FixedArray[Double],
  repeat~ : Bool = false,
) -> Bool {
  let pick = "ahandwrittennoteinthemargin."
  let left = @citation.SpellingBook::new([a]).unwrap()
  let right = @citation.SpellingBook::new(if repeat { [b, b] } else { [b] }).unwrap()
  let g = match grid {
    Some(points) => points
    None => reflow_grid(b)
  }
  printed(a, pick).line_witness(
    printed(b, pick),
    left,
    right,
    reflow_grid(a),
    g,
  )
}

///|
test "line break proof needs unchanged text, ownership of the phrase and valid geometry" {
  let a = trial_record("conservation")
  let b = trial_record("conserv-\nation")
  assert_true(trial_link(a, b))
  assert_true(trial_link(b, a))
  assert_false(trial_link(a, a))
  assert_false(trial_link(b, b))
  assert_false(trial_link(a, b, repeat=true))
  assert_false(trial_link(a, b, grid=[]))
  assert_false(trial_link(a, trial_record("conserv-\nation", after="rejected")))
  assert_false(
    trial_link(
      a,
      trial_record("conserv-\nation", tail="\nAnother conserv-ation project"),
    ),
  )
  let wrong_column = reflow_grid(b)
  let cut = b
    .replace_all(old=" ", new="")
    .replace_all(old="\n", new="")
    .find("-")
    .unwrap()
  wrong_column[8 * (cut + 1)] += 120.0
  assert_false(trial_link(a, b, grid=wrong_column))
  let flat = reflow_grid(b)
  flat[8 * (cut + 1) + 1] = flat[8 * cut + 1]
  assert_false(trial_link(a, b, grid=flat))
}

///|
test "numbers, negatives, letter case and token boundaries stay visible after joining" {
  let a = trial_record("conservation")
  let b = trial_record("conserv-\nation")
  for
    altered in [
      b.replace_all(old="Five", new="Four"),
      b.replace_all(old="agreed", new="did not agree"),
      b.replace_all(old="preserve", new="Preserve"),
      b.replace_all(old="the practice", new="thepractice"),
      b.replace_all(old="a handwritten", new="ahandwritten"),
      b.replace_all(old="experts", new="experts 2"),
      b.replace_all(old="conserv-\n", new="conserv−\n"),
      b.replace_all(old="conserv-\n", new="conserv-\n "),
    ] {
    assert_false(trial_link(a, altered))
  }
}
