///|
test "a printed word may continue on the next baseline of one column" {
  let grid = FixedArray::makei(8 * 40, i => {
    let cell = i / 8
    let x = (cell % 20).to_double() * 5.0
    let y = if cell < 20 { 112.0 } else { 100.0 }
    match i % 8 {
      0 => x
      2 => x + 5.0
      1 | 3 => y
      5 => 10.0
      6 => 0.8
      7 => -0.2
      _ => 0.0
    }
  })
  inspect(printed_break(grid, 0, 19, 40, 2, 6), content="true")
  inspect(printed_break(grid, 0, 19, 40, 1, 6), content="false")
  inspect(printed_break(grid, -1, 19, 40, 2, 6), content="false")
  inspect(printed_break(grid, 0, 19, 41, 2, 6), content="false")
  inspect(printed_break(grid, 0, 19, 25, 2, 6), content="false")
  inspect(printed_break(grid, 0, 19, 40, 20, 6), content="false")
  inspect(printed_break(grid, 18, 19, 40, 2, 6), content="false")
  inspect(printed_break(grid, 0, 20, 40, 2, 6), content="false")
  inspect(printed_break(grid, 0, 19, 40, 9, 20), content="true")
  for
    i in [0, 17 * 8 + 4, 18 * 8 + 2, 20 * 8, 21 * 8 + 5, 23 * 8 + 3, 39 * 8 + 2] {
    let v = grid[i]
    grid[i] = v + 101.0
    inspect(printed_break(grid, 0, 19, 40, 2, 6), content="false")
    grid[i] = v
  }
  grid[20 * 8 + 1] = 112.0
  inspect(printed_break(grid, 0, 19, 40, 2, 6), content="false")
  inspect(printed_break([], 0, 0, 0, 2, 2), content="false")
}
