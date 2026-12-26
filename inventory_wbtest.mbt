///|
test "preflight distinguishes embedded, manual and visual-only notes" {
  let note : Message = { author: "云", body: "*要点*", }
  let e : Entry = {
    page: 0,
    kind: "Highlight",
    issue: "",
    quote: "第一行\n第二行",
    note,
    replies: [{ author: "A", body: "收到", }],
  }
  let data : SourceNotes = {
    title: "a.pdf",
    page_count: 3,
    empty: 1,
    failed: 0,
    entries: [
      e,
      { ..e, issue: "standalone", kind: "Text", quote: "", replies: [], },
      { ..e, page: 1, kind: "Stamp", issue: "shape", quote: "", replies: [], },
      { ..e, page: 2, issue: "geometry", replies: [], },
      { ..e, page: 3, },
    ],
  }
  let summary = inventory(data)
  assert_eq(summary.total, 4)
  assert_eq(summary.anchored, 1)
  assert_eq(summary.annotated_pages, 3)
  assert_eq(summary.replies, 1)
  assert_eq(summary.other, 1)
  assert_eq(summary.manual, 2)
  let s = notes_markdown(data)
  assert_true(s[:].find("> 第一行\n> 第二行"[:]) is Some(_))
  assert_true(s[:].find("- 回复 · **A**"[:]) is Some(_))
  assert_true(s[:].find("第 4 页"[:]) is None)
}

///|
test "exported note text cannot introduce an image or raw HTML tag" {
  let s = markdown_safe("# Title\n<img>![x](image.png) **hi** & 𠮷")
  assert_true(s[:].find("!["[:]) is None)
  assert_true(s[:].find("<img>"[:]) is None)
  assert_true(s[:].find("&lt;img&gt;"[:]) is Some(_))
  assert_true(s[:].find("𠮷"[:]) is Some(_))
  assert_true(s[:].find("\n"[:]) is None)
}

///|
test "a document with no recoverable text is not an empty success" {
  let data : SourceNotes = {
    title: "",
    page_count: 3,
    empty: 3,
    failed: 1,
    entries: [],
  }
  let info = inventory(data)
  assert_true(info.no_text)
  assert_true(info.partial)
  assert_eq(info.total, 0)
}
