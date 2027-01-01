///|
test "English headings never replace Chinese content or speaker names" {
  let original : Entry = {
    page: 1,
    kind: "Highlight",
    issue: "",
    quote: "## 第 9 页\nCafé & cost < 5",
    note: { author: "回复", body: "阅读摘录 [1] · 高亮" },
    replies: [
      { author: "Zoë", body: "仍应保留 18 分钟。" },
      { author: "", body: "" },
    ],
  }
  let src : SourceNotes = {
    title: "校样.pdf",
    page_count: 2,
    empty: 1,
    failed: 1,
    entries: [original, { ..original, page: 99 }],
  }
  let doc = notes_markdown_en(src)
  assert_true(doc.has_prefix("# Reading notes\n"))
  assert_true(doc.contains("**Source** 校样.pdf"))
  assert_true(doc.contains("Annotations: 1 · Annotated pages: 1 · Replies: 2"))
  assert_true(doc.contains("## Page 2\n"))
  assert_false(doc.contains("## Page 100\n"))
  assert_true(doc.contains("> \\#\\# 第 9 页\n> Café &amp; cost &lt; 5"))
  assert_true(doc.contains("**回复** 阅读摘录 \\[1\\] · 高亮"))
  assert_true(doc.contains("- Reply · **Zoë** 仍应保留 18 分钟。"))
  assert_true(doc.contains("- Reply · **Unsigned** (No note)"))
  assert_true(notes_markdown(src).has_prefix("# 阅读摘录\n"))
}

///|
test "English excerpts report geometry and drawings without inventing notes" {
  let mark : Entry = {
    page: 0,
    kind: "Square",
    issue: "shape",
    quote: "",
    note: { author: "", body: "" },
    replies: [],
  }
  let src : SourceNotes = {
    title: "A&B.pdf",
    page_count: 1,
    empty: 0,
    failed: 0,
    entries: [
      mark, { ..mark, issue: "geometry", kind: "FreeText" },
      { ..mark, issue: "other", kind: "<custom>" },
    ],
  }
  let doc = notes_markdown_en(src)
  assert_true(doc.contains("### 1 · Rectangle\n\nText only."))
  assert_true(doc.contains("### 2 · Text box\n\nCheck the selection boundaries"))
  assert_true(doc.contains("### 3 · &lt;custom&gt;\n\nNo continuous passage"))
  assert_false(doc.contains("Unsigned"))
}
