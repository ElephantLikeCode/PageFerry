///|
/// A complete consumer of the public library, with no JS adapter or PDF
/// dependency. Run "moon run cmd/walkthrough --target wasm-gc".
fn page(lines : Array[String]) -> @ferry.Page {
  let offsets = []
  let mut text = ""
  for s in lines {
    offsets.push(text.length())
    text += s
  }
  { text, lines: offsets, }
}

///|
fn main {
  let left = "寄存业务请前往西厅的常设服务窗口。"
  let right = "如有疑问可以将复核表格投入信箱。"
  let old = "取件时需要提供纸质凭证。"
  let new_text = "取件时无需提供纸质凭证。"
  let before : @ferry.Book = {
    pages: [
      page([left, "到店办理", old, "请查阅纸质说明。", right]),
    ],
  }
  let after : @ferry.Book = {
    pages: [
      page([
        "临时窗口位于东厅的移动服务站。", "到店办理", old, "请查阅纸质说明。",
        "此处仅处理临时业务。",
      ]),
      page([
        left, "人工受理", new_text, "可到咨询台查看说明。", right,
      ]),
    ],
  }
  let start = before.pages[0].lines[2]
  let selection : @ferry.Span = { page: 0, start, end: start + old.length(), }
  let result = @ferry.locate(before, after, selection)
  println("原文　" + old)
  println("状态　" + result.status + " · " + result.reason)
  for candidate in result.choices {
    let dest = candidate.to
    let snippet = after.pages[dest.page].text[dest.start:dest.end].to_owned()
    let label = if candidate.exact { "相同原句" } else { "改写候选" }
    println("\{label}　第 \{dest.page+1} 页　" + snippet)
  }
  for s in @ferry.boundary_evidence(before, selection, after) {
    let witness = after.pages[s.page].text[s.start:s.end].to_owned()
    println("依据　" + witness)
  }
  let diff = @ferry.compare_text(old, new_text)
  for part in diff.parts {
    if !part.same {
      println("改动　" + part.before + " → " + part.after)
    }
  }
}

///|
test "embedding example uses normalized offsets and physical pages" {
  let p = page(["库存管理通知", "保留凭证。"])
  let b : @ferry.Book = { pages: [p], }
  let s : @ferry.Span = { page: 0, start: 6, end: 11, }
  assert_true(b.check() && b.valid(s))
  let v = @ferry.locate(b, b, s)
  assert_eq(v.status, "same")
  assert_true(v.choices[0].to == s)
}
