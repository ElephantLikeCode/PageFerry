# Checking a saved copy by byline

Import `"ElephantLikeCode/page_ferry/inspection/handover"`. Reopen the saved PDF first. Supply the recorded original, the pending decision and the values read from the actual copy.

```moonbit
test "one edited note and one intentionally omitted note" {
  let status = @handover.classify(2, "Lin", "18 min", "12 min", 4, "Lin", "12 min", 4)
  assert_true(status is Amended)
  let sheet = @handover.Ledger::new(1)
  assert_eq(sheet.append(0, "Lin", status, 1), 0)
  assert_eq(sheet.append(1, "Lin", LeftInSource, 0), 0)
  assert_true(sheet.seal(2))
  assert_eq(sheet.count(0, Amended), 1)
}
```

For `classify`, the action is 0 for undecided, 1 for intentionally left in the original, or 2 for selected. Page indices start at zero. For unwritten notes, use -1 for both pages and empty strings for saved fields. A disagreement in page, byline or expected note text yields `Inconsistent`. Checking the exact highlighted characters is a separate step.

Initialize the ledger with the physical object count. Append each logical note in source order, including omissions. A continuation on another page counts as a second object for one note. Group numbers follow the first literal appearance of each byline. A failed or unsealed ledger returns -1 for counts. A name is metadata and does not establish who made an edit.
