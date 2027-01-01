# Reviewing a repeated quotation

Import `"ElephantLikeCode/page_ferry/inspection/reviewcopy"`. Use this when an author repeats a passage from a numbered review. The old selection belongs to the original review. Both copies may be legitimate destinations.

```moonbit
test "the original comes after the quotation" {
  let phrase = "Please report weekday traffic."
  let candidate = @reviewcopy.route(2, -2, 2, phrase, phrase, phrase)
  assert_true(candidate is OfferOriginal(1))
  assert_true(@reviewcopy.route(2, 1, -2, phrase, phrase, phrase) is Unclear)
}
```

The first three arguments encode the section of the source, then each candidate. A positive number from 1 through 99 denotes a review. Its negative denotes that review inside the response. Zero means the section is uncertain. The next three arguments supply the corresponding selections.

`OfferOriginal(0)` identifies the first candidate and `OfferOriginal(1)` the second. Only offer this choice after confirming that the passage has exactly two plausible destinations. The function checks wording, including case and punctuation. A matching number on a page does not authenticate a reviewer. Keep the choice reversible and require confirmation.
