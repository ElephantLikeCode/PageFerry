///|
test "one isolated reference next to a phrase, with other material on the far side" {
  assert_eq(
    @bounds.edge_citation("13%", "8s|25s|13%", "34s|16%", "LLR", "LR", true),
    Some((2, 1)),
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|25s", "16%|34s|2s", "LR", "LRR", false),
    Some((0, 0)),
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|25s", "16%|34s|2s", "LR", "LRR", true),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|25s", "16%|34s|2s", "QR", "LRR", false),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|25s", "16%|34s|13%", "LR", "LRR", false),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|16%", "16%|34s|2s", "LR", "LRR", false),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|25s", "16%|34s|16%", "LR", "LRR", false),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%", "13%|25s", "16%|34s|2s", "LR", "LLR", false),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%|5s", "13%|25s", "16%|34s|2s", "LR", "LRR", false),
    None,
  )
  assert_eq(
    @bounds.edge_citation("13%", "<13%|25s", "<16%|34s", "LR", "LR", false),
    None,
  )
}
