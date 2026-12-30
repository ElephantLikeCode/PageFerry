///|
/// The stored quad ends at the edge of the next, elevated glyph even
/// though its estimated center lies outside the user's selection. This
/// is a warning only. It cannot authorize an automatic projection.
pub fn missed_end(
  grid : FixedArray[Double],
  at : Int32,
  saved : FixedArray[Double],
  unit : Double,
) -> Bool {
  if !unit.is_finite() ||
    unit < 0.1 ||
    unit > 10.0 ||
    saved.length() != 8 ||
    !horizontal(saved, 0) ||
    grid.length() % 8 != 0 ||
    at < 1 ||
    at >= grid.length() / 8 {
    return false
  }
  let i = at * 8
  let em = grid[i + 5]
  let rise = grid[i + 1] - grid[i - 7]
  let w = grid[i + 2] - grid[i]
  let (_, cy) = center(grid, i)
  em * unit >= 4.0 &&
  em * unit <= 32.0 &&
  grid[i + 4].abs() <= 0.001 &&
  grid[i - 4].abs() <= 0.001 &&
  (grid[i + 1] - grid[i + 3]).abs() * unit <= 0.01 &&
  rise >= 0.45 * em &&
  rise <= 1.12 * em &&
  w >= 0.3 * em &&
  w <= 1.8 * em &&
  grid[i] >= grid[i - 6] - 0.05 / unit &&
  grid[i] <= grid[i - 6] + em &&
  saved[0] < grid[i - 8] &&
  (saved[2] - grid[i + 2]).abs() * unit <= 0.035 &&
  saved[1] >= grid[i + 1] - 0.1 * em &&
  saved[1] < cy &&
  saved[5] <= grid[i + 1] - 0.8 * em
}
