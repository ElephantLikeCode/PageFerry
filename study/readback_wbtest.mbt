///|
let set_three =
  #|[
  #| {"id":"case-0001","kind":"printed","page":0,"after":[[0,0],[0,1]]},
  #| {"id":"case-0002","kind":"unknown","after":[]},
  #| {"id":"case-0003","kind":"veto","after":[]}
  #|]

///|
test "two actual PDFs, two independently tracked output modes" {
  let book = begin_copies(2, set_three)
  let marks =
    #|[
    #| {"id":"case-0001","copy":0,"vertices":[0,0,4,0,0,1,4,1]},
    #| {"id":"case-0001","copy":1,"vertices":[2,1,2,0,0,0,0,1]},
    #| {"id":"case-0002","copy":1,"vertices":[2,1,2,0,0,0,0,1]},
    #| {"id":"case-0003","copy":1,"vertices":[2,1,2,0,0,0,0,1]},
    #| {"id":"","copy":1,"vertices":[2,1,2,0,0,0,0,1]}
    #|]
  assert_true(inspect_sheet(book, 0, [2], [0, 0, 2, 1, 2, 0, 4, 1], marks))
  assert_eq(finish_copies(book), "")
  assert_true(inspect_sheet(book, 1, [], [], "[]"))
  let result = finish_copies(book)
  assert_true(result.contains("\"automatic\":\"=..\""))
  assert_true(result.contains("\"all_suggestions\":\"p?!\""))
  assert_true(result.contains("\"second_unassigned\":1"))
}

///|
test "a wrong page, duplicate output and two disjoint boxes remain distinguishable" {
  let book = begin_copies(2, set_three)
  let mark =
    #|[{"id":"case-0001","copy":0,"vertices":[0,0,2,0,0,1,2,1]}]
  assert_true(inspect_sheet(book, 0, [2], [0, 0, 1, 1, 1, 0, 2, 1], mark))
  let later =
    #|[{"id":"case-0001","copy":0,"vertices":[0,0,2,0,0,1,2,1]},
    #| {"id":"case-0001","copy":1,"vertices":[0,0,2,0,0,1,2,1]}]
  assert_true(inspect_sheet(book, 1, [2], [0, 0, 1, 1, 1, 0, 2, 1], later))
  let result = finish_copies(book)
  assert_true(result.contains("\"automatic\":\"r..\""))
  assert_true(result.contains("\"all_suggestions\":\"w..\""))
  assert_eq(
    boxes_for([2, 1, 0, 0, 2, 0, 0, 1, 3, 5, 4, 8, 3, 8, 4, 5]),
    Some([0, 0, 2, 1, 3, 5, 4, 8]),
  )
}

///|
test "skipped pages, bogus IDs and malformed coordinates fail closed" {
  assert_true(begin_copies(0, set_three) is None)
  assert_true(
    begin_copies(1, set_three.replace_all(old="case-0002", new="case-0001"))
    is None,
  )
  assert_true(
    begin_copies(1, set_three.replace_all(old="unknown", new="joined")) is None,
  )
  let skipped = begin_copies(2, set_three)
  assert_false(inspect_sheet(skipped, 1, [], [], "[]"))
  assert_false(inspect_sheet(skipped, 0, [], [], "[]"))
  assert_eq(finish_copies(skipped), "")
  let mark =
    #|[{"id":"case-0001","copy":0,"vertices":[0,0,2,0,0,1,2,1]}]
  for
    (before, after) in [
      ("case-0001", "case-0004"),
      ("case-0001", "bad"),
      ("0,0,2", "2"),
      ("\"copy\":0", "\"copy\":3"),
    ] {
    let rejected = begin_copies(1, set_three)
    assert_false(
      inspect_sheet(
        rejected,
        0,
        [],
        [],
        mark.replace_all(old=before, new=after),
      ),
    )
    assert_eq(finish_copies(rejected), "")
  }
}
