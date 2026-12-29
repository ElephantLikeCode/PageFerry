///|
/// A changed quote can explain a conflict, but can never be batch-approved.
fn add_unique(items : Array[Proposal], candidate : Proposal) -> Unit {
  if items.length() >= 6 {
    return
  }
  for i in items {
    if i.to == candidate.to && i.continuation == candidate.continuation {
      return
    }
  }
  items.push(candidate)
}

///|
fn locate_page(a : Book, b : Book, x : Span) -> Verdict {
  if !a.valid(x) {
    return refusal("bounds")
  }
  let q = a.quote(x)
  let hits = b.occurrences(q, 120)
  let region = if hits.length() > 1 ||
    (hits.length() == 1 && scope_changed(a, x, b, hits[0])) {
    stable_region(a, x, b)
  } else {
    None
  }
  let place = if hits.length() > 1 && region is None {
    titled_window(a, x, b)
  } else {
    None
  }
  let pool = if hits.length() >= 120 {
    focused_hits(a, x, b, hits, region)
  } else {
    hits
  }
  if place is Some(y) && !pool.contains(y) {
    pool.push(y)
  }
  let options : Array[Proposal] = []
  for y in pool {
    let c = context(a, x, b, y)
    let conflict = chapter_conflict(a, x, b, y)
    let penalty = if conflict {
      24
    } else if scope_changed(a, x, b, y) {
      16
    } else {
      0
    }
    // The matching body can rank a result first even when a changed
    // header still prevents it from being batch-confirmed.
    let stable = region == Some(y) || place == Some(y)
    options.push({
      to: y,
      continuation: None,
      exact: true,
      text_score: 100,
      context_score: c,
      score: c - penalty + (if stable { 32 } else { 0 }),
      evidence: if stable {
        "block"
      } else {
        "quote"
      },
    })
  }
  options.sort_by((l, r) => r.score.compare(l.score))
  let winners : Array[Proposal] = []
  let flags : Array[String] = []
  let best = if options.is_empty() { None } else { Some(options[0].to) }
  let mut reason = "no_hit"
  let mut clear = false
  let mut scope = false
  let mut occupied = false
  if best is Some(y) {
    let copies = a.occurrences(q, 120)
    let top = options[0]
    let tied = options.length() > 1 && top.score - options[1].score < 5
    let scarce = q.length() < 3
    let weak = top.context_score < (if options.length() > 1 { 66 } else { 49 })
    let overflow = hits.length() >= 120 || copies.length() >= 120
    scope = chapter_conflict(a, x, b, y) || scope_changed(a, x, b, y)
    occupied = region != Some(y) &&
      !overflow &&
      competing_source(a, x, b, y, copies)
    if scope {
      flags.push("scope")
    }
    if occupied {
      flags.push("claimed")
    }
    if overflow {
      flags.push("many")
    }
    if tied {
      flags.push("tie")
    }
    if scarce {
      flags.push("short")
    }
    if weak {
      flags.push("weak")
    }
    if flags.is_empty() {
      reason = "aligned"
      clear = true
    } else {
      reason = flags[0]
    }
  }
  let mut changed = false
  let mut deleted = false
  if enclosure(a, x, b) is Some(slot) {
    if b.valid(slot) && b.quote(slot) != q {
      let candidate = b.quote(slot)
      let sim = if q.length() <= 512 && candidate.length() <= 768 {
        affinity(q, candidate)
      } else {
        0
      }
      let c = context(a, x, b, slot)
      // A retained neighbor with the same pair of flanks can own this
      // slot already. Check the reverse direction before claiming an edit.
      let mut owned = false
      for other in a.occurrences(candidate, 8) {
        if other != x &&
          a.label(other) == b.label(slot) &&
          context(b, slot, a, other) >= c {
          owned = true
          break
        }
      }
      if !owned &&
        (
          region is None ||
          region != best ||
          (scope && options[0].evidence != "block")
        ) &&
        (best is None || !clear || c + 4 >= options[0].context_score) &&
        (c >= 56 || sim >= 62) {
        // A new standalone line before a marked sentence can be detected
        // as a new heading. Under this single risk, require the exact mark
        // to retain its line boundary and strong two-sided support. Preserve
        // the scope warning and the wider choice, never allow batching.
        let line_insert = scope &&
          flags.length() == 1 &&
          options.length() == 1 &&
          best is Some(y) &&
          c >= 76 &&
          slot.start < y.start &&
          a.pages[x.page].lines.contains(x.start) &&
          b.pages[y.page].lines.contains(y.start) &&
          b.pages[y.page].lines.contains(slot.start)
        if (clear || line_insert) &&
          best is Some(y) &&
          retained_edge(b, y, slot) {
          clear = false
          reason = "addition"
          flags.push(reason)
          add_unique(winners, options[0])
        } else if clear && best is Some(y) && edge_qualifier(a, x, b, y, slot) {
          clear = false
          reason = "surrounding"
          flags.push(reason)
          add_unique(winners, options[0])
        } else {
          changed = true
          reason = "slot"
        }
        flags.push("revision")
        add_unique(winners, {
          to: slot,
          continuation: None,
          exact: false,
          text_score: sim,
          context_score: c,
          score: 100,
          evidence: "anchors",
        })
      }
    } else if slot.start == slot.end {
      deleted = true
      reason = "removed"
      flags.push("removed")
    }
  }
  if !deleted && !changed && (best is None || scope || occupied) {
    let alternates = alternatives(a, x, b, best)
    if !alternates.is_empty() {
      let top = alternates[0]
      let on_page = match best {
        Some(y) => y.page == top.to.page
        None => false
      }
      if top.context_score >= 52 ||
        (on_page && top.text_score >= 62) ||
        top.score >= 66 {
        changed = true
        flags.push("revision")
        reason = if scope || occupied { "reused" } else { "similar" }
        add_unique(winners, top)
        for o in options {
          add_unique(winners, o)
        }
        for other in alternates {
          if top.score - other.score < 10 {
            add_unique(winners, other)
          }
        }
      }
    }
  }
  for o in options {
    add_unique(winners, o)
  }
  if clear &&
    !changed &&
    !deleted &&
    best is Some(y) &&
    frame_changed(a, x, b, y) {
    clear = false
    reason = "surrounding"
    flags.push(reason)
  }
  // Stronger evidence must point to the exact hit already ranked first.
  // Do not rehabilitate any detected replacement, deletion or wider edit.
  if !clear &&
    !changed &&
    !deleted &&
    best is Some(y) &&
    corroborate(a, x, b, y, flags) is Some(why) {
    return { status: "same", reason: why, choices: winners, risks: [], }
  }
  if !changed &&
    !deleted &&
    place is Some(y) &&
    best == Some(y) &&
    flags
    .iter()
    .all(f => {
      f == "many" || f == "short" || f == "tie" || f == "claimed" || f == "weak"
    }) {
    return { status: "same", reason: "window", choices: winners, risks: [], }
  }
  // This witness only acts on otherwise unresolved exact matches.
  if !clear &&
    !changed &&
    !deleted &&
    best is Some(y) &&
    preserved_block(a, x, b, y, flags) {
    return {
      status: "same",
      reason: "intact_block",
      choices: winners,
      risks: [],
    }
  }
  if !clear &&
    !changed &&
    !deleted &&
    best is Some(y) &&
    paired_neighborhood(a, x, b, y, flags) is Some(check) {
    return { status: "review", reason: check, choices: winners, risks: flags, }
  }
  if !clear &&
    !changed &&
    !deleted &&
    best is Some(y) &&
    reading_pair(a, x, b, y, flags) {
    return {
      status: "review",
      reason: "reading_pair",
      choices: winners,
      risks: flags,
    }
  }
  if clear &&
    !changed &&
    !deleted &&
    best is Some(y) &&
    island_quote(a, x, b, y) {
    return {
      status: "review",
      reason: "island",
      choices: winners,
      risks: ["island"],
    }
  }
  let status = if changed {
    "changed"
  } else if winners.is_empty() {
    "missing"
  } else if clear && !deleted {
    "same"
  } else {
    "review"
  }
  { status, reason, choices: winners, risks: flags, }
}
