///|
fn header_fixture(
  index : Int32,
  opposite~ : Bool = false,
  title~ : String = "",
  words~ : String = "west window",
) -> (PrintedPage, FixedArray[Double]) {
  let number = (index + 1).to_string()
  let raw = number +
    "\n" +
    (if title == "" { "" } else { title + "\n" }) +
    "An inventory of the objects found during the restoration was published last year.\n" +
    "The records include several folios of architectural plans and working drawings.\n" +
    "These include an elevation drawn in pencil by the original survey team.\n" +
    "The drawing shows the exact position of the " +
    words +
    " in the old hall.\n" +
    "It is the only opening with an original frame and all the panes still in place.\n" +
    "These details were recorded by a second observer in a different light.\n" +
    "The photographs are stored with the other papers in the county archives."
  let starts = []
  let lines = []
  let contents = StringBuilder()
  let grid : Array[Double] = []
  let mut line = 0
  let mut col = 0
  let mut offset = 0
  let top = if title == "" { 1 } else { 2 }
  for c in raw {
    if c == '\n' {
      line += 1
      col = 0
    } else {
      if col == 0 {
        lines.push(starts.length())
      }
      if c != ' ' {
        let base = if line == 0 {
          if opposite && index % 2 == 1 {
            48.0
          } else {
            555.0 - number.length().to_double() * 5.0
          }
        } else if line < top {
          140.0
        } else {
          54.0
        }
        let x = base + col.to_double() * 5.0
        let y = if line < top {
          754.0
        } else {
          720.0 - (line - top).to_double() * 15.0
        }
        for v in [x, y, x + 5.0, y, 0.0, 10.0, 0.8, -0.2] {
          grid.push(v)
        }
        starts.push(offset)
        contents.write_char(c)
      }
      col += 1
    }
    offset += 1
  }
  starts.push(offset)
  let p = PrintedPage::from_layout(
    contents.to_string(),
    raw,
    FixedArray::makei(starts.length(), i => starts[i]),
    FixedArray::makei(lines.length(), i => lines[i]),
  ).unwrap()
  (p, FixedArray::makei(grid.length(), i => grid[i]))
}

///|
fn run_fixture(
  index : Int32,
  opposite~ : Bool = false,
  title~ : String = "",
  words~ : String = "west window",
) -> (RunningHeads, Passage) {
  let run = RunningHeads::new(index - 2)
  for i in (index - 2)..<(index + 3) {
    let (page, grid) = header_fixture(i, opposite~, title~, words~)
    ignore(run.append(i, page, grid, [0.0, 0.0, 612.0, 792.0], 1.0))
  }
  let (p, _) = header_fixture(index, opposite~, title~, words~)
  let first = p.text.find("Thedrawingshowstheexactposition").unwrap()
  (run, p.passage(first, first + 29).unwrap())
}

///|
test "upper margins must agree across a full run, including the other side of the spread" {
  for opposite in [true, false] {
    let (old, a) = run_fixture(8, opposite~)
    let (next, b) = run_fixture(9, opposite~)
    let u = PassageIndex::new([a.page.text])
    let v = PassageIndex::new([b.page.text])
    assert_true(a.running_header(b, 8, 9, old, next, u, v))
    assert_true(b.running_header(a, 9, 8, next, old, v, u))
    // The two synthetic books share four identical leaves. Overlapping
    // windows agree, while substituting a different leaf must fail.
    assert_true(a.running_header(b, 8, 9, next, old, u, v))
    assert_false(a.running_header(b, 9, 8, old, next, u, v))
    let repeated = PassageIndex::new([b.page.text, b.page.text])
    assert_false(a.running_header(b, 8, 9, old, next, u, repeated))
    let (new_title, c) = run_fixture(9, opposite~, title="HISTORICAL RECORDS")
    assert_false(
      a.running_header(
        c,
        8,
        9,
        old,
        new_title,
        u,
        PassageIndex::new([c.page.text]),
      ),
    )
    let (new_text, d) = run_fixture(9, opposite~, words="east window")
    assert_false(
      a.running_header(
        d,
        8,
        9,
        old,
        new_text,
        u,
        PassageIndex::new([d.page.text]),
      ),
    )
    let (other, e) = run_fixture(9, opposite=!opposite)
    assert_false(a.running_header(e, 8, 9, old, other, u, v))
  }
}

///|
test "do not accept a digit in the body, a discontinuity, a bad grid, or a nonphysical page" {
  let box : FixedArray[Double] = [0.0, 0.0, 612.0, 792.0]
  let (p, g) = header_fixture(3)
  for index in [0, 2, 4] {
    let run = RunningHeads::new(3)
    assert_false(run.append(index, p, g, box, 1.0))
    assert_false(run.append(3, p, g, box, 1.0))
  }
  assert_false(RunningHeads::new(3).append(3, p, [], box, 1.0))
  assert_false(RunningHeads::new(3).append(3, p, g, box, 2.0))
  assert_false(RunningHeads::new(3).append(3, p, g, [], 1.0))
  for
    (k, v) in [
      (0, 300.0),
      (1, 630.0),
      (2, 300.0),
      (4, 1.0),
      (5, 0.0),
      (9, 750.0),
    ] {
    let copy = g.copy()
    copy[k] = v
    assert_false(RunningHeads::new(3).append(3, p, copy, box, 1.0))
  }
  assert_true(interrupted_number(5, "5", "9", "7"))
  for label in ["6", "8.1", "Chapter", "", "V", "12.50"] {
    assert_false(interrupted_number(5, "5", label, "7"))
  }
  assert_false(interrupted_number(5, "4", "9", "7"))
  assert_false(interrupted_number(5, "5", "9", "8"))
}
