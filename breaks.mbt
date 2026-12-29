///|
/// Prefix links permit overlap ("aba" inside "ababa") without trying all
/// possible split positions in a quotation. One table per source passage.
fn prefix_links(q : String) -> Array[Int32] {
  let links = Array::make(q.length(), 0)
  let mut matched = 0
  for i = 1; i < q.length(); i = i + 1 {
    while matched > 0 && q[i] != q[matched] {
      matched = links[matched - 1]
    }
    if q[i] == q[matched] {
      matched += 1
    }
    links[i] = matched
  }
  links
}

///|
fn left_fragment(
  text : String,
  end : Int32,
  q : String,
  links : Array[Int32],
) -> Int32 {
  let mut matched = 0
  // A whole quote belongs to the single-page path.
  for i = (end - q.length() + 1).max(0); i < end; i = i + 1 {
    while matched > 0 && text[i] != q[matched] {
      matched = links[matched - 1]
    }
    if text[i] == q[matched] {
      matched += 1
    }
  }
  matched
}

///|
fn numbered_edge(line : String) -> Bool {
  if line.is_empty() || line.length() > 10 {
    return false
  }
  let mut digits = 0
  for c in line {
    if c >= '0' && c <= '9' {
      digits += 1
    } else if c != '/' && c != '-' && c != '第' && c != '页' {
      return false
    }
  }
  digits > 0 && digits <= 6
}

///|
/// The two intervals use separate physical pages. Skip at most one terminal
/// line on each side and only when it is a page number or repeating furniture.
/// Every such transfer is a review item, including apparently perfect matches.
fn across(a : Book, x : Span, b : Book, q : String) -> Array[Proposal] {
  let out : Array[Proposal] = []
  if q.length() < 7 || q.length() > 4096 || b.pages.length() < 2 {
    return out
  }
  let links = prefix_links(q)
  let l = a.left(x, 95)
  let r = a.right(x, 95)
  let counts : Map[String, Int32] = Map([])
  for page in b.pages {
    if page.lines.length() < 2 {
      continue
    }
    for index in [0, page.lines.length() - 1] {
      let edge = page.row(index)
      if edge.length() > 80 {
        continue
      }
      counts[edge] = counts.get(edge).unwrap_or(0) + 1
    }
  }
  for p = 0; p + 1 < b.pages.length(); p = p + 1 {
    let first = b.pages[p]
    let next = b.pages[p + 1]
    if first.text.is_empty() || next.text.is_empty() {
      continue
    }
    let ends = [first.text.length()]
    let starts = [0]
    let last = first.lines.length() - 1
    if last >= 1 {
      let foot = first.row(last)
      if numbered_edge(foot) || counts.get(foot).unwrap_or(0) >= 3 {
        ends.push(first.lines[last])
      }
    }
    if next.lines.length() >= 2 {
      let header = next.row(0)
      if numbered_edge(header) || counts.get(header).unwrap_or(0) >= 3 {
        starts.push(next.lines[1])
      }
    }
    for end in ends {
      let mut k = left_fragment(first.text, end, q, links)
      while k >= 2 {
        let other = q.length() - k
        if other >= 2 {
          for start in starts {
            if start + other > next.text.length() ||
              next.text[start:start + other] != q[k:] {
              continue
            }
            let frag : Span = { page: p, start: end - k, end, }
            let tail : Span = { page: p + 1, start, end: start + other, }
            let mut total = 0
            let mut weight = 0
            if l.length() >= 3 {
              total += flank(l, b.left(frag, l.length()), true)
              weight += 1
            }
            if r.length() >= 3 {
              total += flank(r, b.right(tail, r.length()), false)
              weight += 1
            }
            let support = if weight > 0 { total / weight } else { 0 }
            if support < 30 && q.length() < 18 {
              continue
            }
            let score = support -
              (if scope_changed(a, x, b, frag) { 20 } else { 0 })
            add_unique(out, {
              to: frag,
              continuation: Some(tail),
              exact: true,
              text_score: 100,
              context_score: support,
              score,
              evidence: "pages",
            })
          }
        }
        k = links[k - 1]
        if out.length() >= 6 {
          break
        }
      }
    }
    if out.length() >= 6 {
      break
    }
  }
  out.sort_by((i, j) => j.score.compare(i.score))
  out
}

///|
/// A quote split by repagination can coexist with a verbatim decoy. Merge
/// candidates conservatively, keeping both intact and explicitly abstaining.
pub fn locate(a : Book, b : Book, x : Span) -> Verdict {
  let result = check_interval(a, x, b, locate_page(a, b, x))
  if !a.valid(x) {
    return result
  }
  let base = follow_sentence(a, x, b, revised_field(a, x, b, result))
  let spans = across(a, x, b, a.quote(x))
  if spans.is_empty() && base.choices.is_empty() && base.status == "missing" {
    let extra = across_insert(a, x, b)
    if !extra.is_empty() {
      return {
        status: "review",
        reason: "split",
        choices: extra,
        risks: ["split", "inset"],
      }
    }
  }
  if spans.is_empty() {
    return base
  }
  let choices = []
  if base.choices.is_empty() ||
    !base.choices[0].exact ||
    spans[0].score > base.choices[0].score + 4 {
    add_unique(choices, spans[0])
    for c in base.choices {
      add_unique(choices, c)
    }
  } else {
    add_unique(choices, base.choices[0])
    add_unique(choices, spans[0])
    for c in base.choices {
      add_unique(choices, c)
    }
  }
  for c in spans {
    add_unique(choices, c)
  }
  let flags = base.risks.copy()
  flags.push("split")
  { status: "review", reason: "split", choices, risks: flags, }
}
