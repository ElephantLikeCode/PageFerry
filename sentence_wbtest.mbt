///|
test "a revised full sentence can continue over two typeset lines" {
  let first = "thefiguresonscreenhavenowbeenreviewed."
  let q = "atthispointthescopedescribeshowtheconfigurationsformasinglecollection."
  let last = "youcanreviewthenamesofthemembersinthelist."
  let a = book([first, q, last])
  let b = book([
    "thefiguresonscreenwerepreviouslyreviewed.", "atthispointthescopedescribeshowthe",
    "newconfigurationsformtwoseparatecollections.", "youcanreviewtheirlabelsinthelist.",
  ])
  let x : Span = {
    page: 0,
    start: first.length(),
    end: first.length() + q.length(),
  }
  let results = sentence_ranges(a, x, b)
  assert_true(!results.is_empty())
  assert_eq(
    b.quote(results[0].to),
    "atthispointthescopedescribeshowthenewconfigurationsformtwoseparatecollections.",
  )
  assert_true(locate(a, b, x).status != "same")
}

///|
test "repeated literal text under a changed heading still needs review" {
  let q = "theoldestavailablecopywillbesavedanddisplayedafterreview."
  let a = book(["priorityapplicants", "next.", q, "pleasecheckthedate."])
  let b = book(["otherapplicants", "next.", q, "pleasecheckthedate."])
  let x : Span = {
    page: 0,
    start: a.pages[0].lines[2],
    end: a.pages[0].lines[3],
  }
  let base : Verdict = {
    status: "review",
    reason: "scope",
    risks: ["scope"],
    choices: [
      {
        to: { page: 0, start: b.pages[0].lines[2], end: b.pages[0].lines[3], },
        continuation: None,
        exact: true,
        evidence: "quote",
        score: 90,
        text_score: 100,
        context_score: 90,
      },
    ],
  }
  assert_false(paragraph_wrap(a, x, b, base))
}
