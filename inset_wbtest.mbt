///|
test "a quotation resumes below a table and its caption" {
  let first = "thefirstobservationwasmadefromtheother"
  let tail = "sideoftheharbourbeforethevesselreturned."
  let a = book([first + tail])
  let b : Book = {
    pages: [
      book(["vessels", first]).pages[0],
      book([
        "tablewithtwelvecategories", "waterairandground", "appendixtable", tail,
        "discussion",
      ]).pages[0],
    ],
  }
  let x = a.occurrences(first + tail, 1)[0]
  let v = locate(a, b, x)
  assert_eq(v.status, "review")
  assert_eq(v.choices[0].evidence, "inset")
  let h = v.choices[0]
  assert_true(h.exact)
  assert_eq(b.quote(h.to), first)
  assert_eq(b.quote(h.continuation.unwrap()), tail)
}

///|
test "a short change in the continuation must be visible" {
  let first = "atdawnweobservedthepopulationagain"
  let tail = "andnotedthethirdmigrationduringthespring."
  let edit = "andnotedthefourthmigrationduringthespring."
  let a = book([first + tail])
  let b : Book = {
    pages: [
      book([first, "anewfootnoteillustratingthetable"]).pages[0],
      book(["additionalcontent", edit]).pages[0],
    ],
  }
  let v = across_insert(a, a.occurrences(first + tail, 1)[0], b)
  assert_eq(v.length(), 1)
  assert_false(v[0].exact)
  assert_eq(b.quote(v[0].continuation.unwrap()), edit)
}

///|
test "separated or repeated edges do not prove a continuation" {
  let first = "pressdownontheleveroneachside"
  let tail = "andverifythevalvepositionafterward"
  let a = book([first + tail])
  let x = a.occurrences(first + tail, 1)[0]
  let b : Book = {
    pages: [book([first]).pages[0], book(["newtable", tail, tail]).pages[0]],
  }
  let c : Book = {
    pages: [
      book([first]).pages[0],
      book(["separatesheet"]).pages[0],
      book([tail]).pages[0],
    ],
  }
  let d : Book = {
    pages: [
      book([first, "unrelatedstuff"]).pages[0],
      book(["missingtheentiresecondhalf", tail]).pages[0],
      book([first]).pages[0],
    ],
  }
  for z in [b, c, d] {
    assert_true(across_insert(a, x, z).is_empty())
  }
  let e : Book = {
    pages: [
      book(["pressdownonthebutton", first]).pages[0],
      book(["insertedfigure", tail]).pages[0],
    ],
  }
  let v = across_insert(a, x, e)
  assert_eq(v.length(), 1)
  assert_eq(e.quote(v[0].to), first)
  assert_eq(seam_cost("boat", "boats"), 1)
  assert_eq(seam_cost("abc", "bcd"), 2)
}

///|
test "a continuation can resume mid-line following new sentences" {
  let first = "afterthestormwestoppedintheharbour."
  let right = "thediversfoundallthreemissingcontainerssafely."
  let edit = "thediversfoundallfourmissingcontainerssafely."
  let a = book([first + right])
  let b : Book = {
    pages: [
      book([first]).pages[0],
      book([
        "twomoreboatsweremooredalongthepier.thediversfoundallfour", "missingcontainerssafely.",
      ]).pages[0],
    ],
  }
  let v = across_insert(a, a.occurrences(first + right, 1)[0], b)
  assert_eq(v.length(), 1)
  assert_false(v[0].exact)
  assert_eq(b.quote(v[0].continuation.unwrap()), edit)
}
