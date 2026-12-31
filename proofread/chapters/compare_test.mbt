///|
fn at(original : @chapters.Place) -> @chapters.Reading {
  {
    place: original,
    words: {
      before: "Earlier records near the tower were consulted to check the ",
      selected: "mean level at the entrance to the harbour",
      after: " and the width of the channel in each separate observation.",
    },
  }
}

///|
test "match a quotation to its enclosing reply, or a report to its original section" {
  let book = @chapters.chapters([
    ["Reviewer #1 (Public review):", "First", "Reviewer #2:", "Second"],
    ["Author response:", "Reviewer #1:", "Quote", "References", "More"],
  ]).unwrap()
  let a = at(book.place(0, 1).unwrap())
  let b = at(book.place(1, 2).unwrap())
  let other = at(book.place(0, 3).unwrap())
  let cut = at(book.place(1, 4).unwrap())
  let x = @chapters.corresponding(b, [a, b]).unwrap()
  assert_eq(x.index, 1)
  assert_true(x.together)
  assert_eq(@chapters.corresponding(a, [a, b]).unwrap().index, 0)
  assert_eq(@chapters.corresponding(a, [a, b, a]), None)
  assert_eq(@chapters.corresponding(a, [other, b]), None)
  assert_eq(@chapters.corresponding(b, [a, cut]), None)
  assert_eq(@chapters.corresponding(cut, [b]), None)
  assert_eq(@chapters.corresponding(a, [b]), None)
  assert_eq(@chapters.corresponding(a, []), None)
  assert_eq(@chapters.corresponding(a, Array::make(13, b)), None)
}

///|
test "whitespace and signs do not silently change meaning" {
  let index = @chapters.chapters([["Reviewer #1:", "Text"]]).unwrap()
  let a = at(index.place(0, 1).unwrap())
  let line = {
    ..a,
    words: {
      ..a.words,
      selected: "mean level at the entrance\nto the harbour",
    },
  }
  let word = {
    ..a,
    words: { ..a.words, selected: "mean level at the entrance tothe harbour", },
  }
  let tail = {
    ..a,
    words: { ..a.words, after: " but the figure has changed.", },
  }
  let hidden = {
    ..a,
    words: { ..a.words, after: "\u{2066}and the width of the channel", },
  }
  assert_true(@chapters.corresponding(a, [line]).unwrap().together)
  assert_eq(@chapters.corresponding(a, [word]), None)
  assert_eq(@chapters.corresponding(a, [hidden]), None)
  assert_false(@chapters.corresponding(a, [tail]).unwrap().together)
  let c = {
    ..a,
    words: {
      ..a.words,
      selected: "the result was −3.4 percent below average",
    },
  }
  let d = {
    ..a,
    words: { ..a.words, selected: "the result was 3.4 percent below average", },
  }
  assert_eq(@chapters.corresponding(c, [d]), None)
}

///|
test "one collision suspends both claims including nested and identical intervals" {
  let marks : Array[@chapters.Region] = [
    { page: 1, start: 30, end: 90, },
    { page: 1, start: 40, end: 50, },
    { page: 1, start: 50, end: 70, },
    { page: 1, start: 90, end: 91, },
    { page: 0, start: 30, end: 90, },
    { page: 1, start: 4, end: 11, },
    { page: 1, start: 4, end: 11, },
  ]
  assert_eq(@chapters.intersections(marks).unwrap(), [
    true, true, true, false, false, true, true,
  ])
  assert_true(@chapters.intersections([{ page: 1, start: 5, end: 5, }]) is None)
  assert_true(
    @chapters.intersections([{ page: -1, start: 0, end: 1, }]) is None,
  )
  assert_true(@chapters.intersections(Array::make(32769, marks[0])) is None)
}

///|
test "sweep agrees with pairwise checks on 100 small layouts" {
  for seed in 0..<100 {
    let a : Array[@chapters.Region] = Array::makei(seed % 27, i => {
      let start = (i * 37 + seed * i + i * i) % 71
      {
        page: (seed + i) % 3,
        start,
        end: start + 1 + (seed * 29 + i * 7) % 11,
      }
    })
    let result = @chapters.intersections(a).unwrap()
    for i, x in a {
      let mut any = false
      for j, y in a {
        if i != j && x.page == y.page && x.start < y.end && y.start < x.end {
          any = true
        }
      }
      assert_eq(result[i], any)
    }
  }
}
