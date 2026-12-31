///|
/// One PDF pair. The order of marks is that of the original PDF. Never
/// reconstruct a missing slot from the order in a downloaded copy.
#derive(FromJson)
priv struct SourceRows {
  key : String
  roles : Array[String]
  auto : String
  group : String
  gamma : String
  reviewed : String
  eligible : String
  clicks : Int32
}

///|
#derive(ToJson)
priv struct SourceTotals {
  mut exact : Int32
  mut opposite : Int32
  mut other : Int32
  mut duplicate : Int32
  mut withheld : Int32
}

///|
fn SourceTotals::empty() -> SourceTotals {
  { exact: 0, opposite: 0, other: 0, duplicate: 0, withheld: 0, }
}

///|
#derive(ToJson)
priv struct Origins {
  marks : Array[(String, Int32)]
  columns : Array[SourceTotals]
  mut papers : Int32
  mut shared : Int32
  mut group_only : Int32
  mut gamma_only : Int32
  mut neither : Int32
  mut selectable : Int32
  mut individual : Int32
  mut review_papers : Int32
  mut one_choice : Int32
}

///|
fn bucket(role : String) -> String? {
  match role {
    "R-QR" | "Q-QR" => Some("both")
    "R-R" | "Q-Q" => Some("same")
    "R-Q" | "Q-R" => Some("other")
    _ => None
  }
}

///|
/// Only true source matches can count as exact. A wrong quotation in
/// another section and an imprecise selection are distinct outcomes.
fn SourceTotals::observe(
  self : SourceTotals,
  column : UInt16,
  kind : String,
  show : Bool,
) -> Bool {
  match column {
    '=' if kind != "other" => if show { self.exact += 1 }
    'X' if kind != "same" => if show { self.opposite += 1 }
    '!' => if show { self.other += 1 }
    '+' => if show { self.duplicate += 1 }
    '.' => if show { self.withheld += 1 }
    _ => return false
  }
  true
}

///|
fn classify_sources(rows : Array[SourceRows], filter : String) -> Origins? {
  if rows.is_empty() ||
    rows.length() > 4096 ||
    !(filter is ("same" | "both" | "other" | "surviving")) {
    return None
  }
  let seen : Map[String, Bool] = Map([])
  let counts : Origins = {
    marks: [],
    columns: Array::makei(4, _ => SourceTotals::empty()),
    papers: 0,
    shared: 0,
    group_only: 0,
    gamma_only: 0,
    neither: 0,
    selectable: 0,
    individual: 0,
    review_papers: 0,
    one_choice: 0,
  }
  for paper in rows {
    let n = paper.roles.length()
    let methods = [paper.auto, paper.group, paper.gamma, paper.reviewed]
    if paper.key.is_empty() ||
      paper.key.length() > 48 ||
      seen.contains(paper.key) ||
      n < 1 ||
      n > 12 ||
      paper.eligible.length() != n ||
      methods.any(column => column.length() != n) {
      return None
    }
    seen[paper.key] = true
    let mut any = false
    let mut read = false
    let mut offered = 0
    let mut checked = 0
    for i, role in paper.roles {
      guard bucket(role) is Some(kind) else { return None }
      let display = filter == kind || (filter == "surviving" && kind != "other")
      for j, column in methods {
        if !counts.columns[j].observe(column[i], kind, display) {
          return None
        }
      }
      let cue = paper.eligible[i]
      match cue {
        'g' if paper.auto[i] == '.' &&
          paper.group[i] != '.' &&
          paper.group[i] != '+' => offered += 1
        'r' if paper.auto[i] == '.' && paper.group[i] == '.' => read = true
        '.' if paper.auto[i] == paper.group[i] => ()
        _ => return None
      }
      if display {
        any = true
        counts.marks.push((paper.key, i))
        if cue == 'g' {
          checked += 1
          counts.selectable += 1
        }
        if cue == 'r' {
          counts.individual += 1
        }
        match (paper.group[i], paper.gamma[i]) {
          ('=', '=') => counts.shared += 1
          ('=', _) => counts.group_only += 1
          (_, '=') => counts.gamma_only += 1
          _ => counts.neither += 1
        }
      }
    }
    // Count actions on the full paper even if only some marks are shown.
    let clicks = if offered > 0 { 4 } else if read { 2 } else { 1 }
    if paper.clicks != clicks {
      return None
    }
    if any {
      counts.papers += 1
    }
    if checked > 0 {
      counts.review_papers += 1
      if offered == 1 {
        counts.one_choice += 1
      }
    }
  }
  Some(counts)
}

///|
/// Count citations by source, validating hidden rows as well as the
/// selected ones. An invalid input returns no partial summary.
#export_name("sourceReport")
pub fn source_report(records : String, filter : String) -> String {
  if records.length() > 2000000 {
    return ""
  }
  let rows : Array[SourceRows] = @json.from_json(@json.parse(records)) catch {
    _ => return ""
  }
  guard classify_sources(rows, filter) is Some(result) else { return "" }
  @json.ToJson::to_json(result).stringify()
}
