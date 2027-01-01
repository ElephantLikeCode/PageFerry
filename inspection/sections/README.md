# Numbered review sections and line breaks

Import `"ElephantLikeCode/page_ferry/inspection/sections"` to check section boundaries and a narrow kind of line-break spacing.

```moonbit
test "the selected lines belong to the second review" {
  let owner = @sections.local_owner([1, 2], [0, 8], 9, 10)
  assert_eq(owner, 2)
  assert_eq(@sections.section_owner(true, owner, 0), -2)
  assert_eq(@sections.local_owner([1, 1], [0, 8], 9, 10), 0)
  assert_true(@sections.same_gap("A full-length report", "A full- length report"))
  assert_false(@sections.same_gap("An estimated 3-4 days", "An estimated 3- 4 days"))
}
```

Pass reviewer numbers and their heading lines in two parallel arrays. The selected line interval is inclusive. Duplicate headings, intersecting headings or unsupported numbering yield zero. The adapter supplies one clearly titled block, with a maximum of 80 headings.

`section_owner` returns a signed section number suitable for the review-copy check. Its final argument is zero for no intervening recommendations, the number on a verified recommendations heading, or a negative value for an unclear heading. `same_gap` tolerates a space after a retained hyphen between Latin letters. It keeps numeric ranges and signs distinct.
