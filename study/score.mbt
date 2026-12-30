///|
/// Anonymous per-mark outcomes. Uppercase mismatch codes meet the
/// original grader's same-page F1 threshold. No text is needed here.
#derive(Eq)
priv enum Outcome {
  Exact
  Near
  Other
  Held
  Unlabelled
  Bypassed
  Failed
}

///|
fn outcome(group : UInt16, code : UInt16) -> Outcome? {
  match code {
    '.' => Some(Held)
    '#' => Some(Failed)
    '?' if group == 'U' => Some(Unlabelled)
    '+' if group == 'U' || group == 'E' => Some(Unlabelled)
    // In the word study h and H mean just the terminal dash
    // is missing. Lower-case h reaches the near-overlap cutoff.
    // x adapts its "!" mismatch, reserved here for policy probes.
    '~' | 'h' if group == 'P' || group == 'J' => Some(Near)
    'H' | 'x' if group == 'P' || group == 'J' => Some(Other)
    '!' if group == 'V' => Some(Bypassed)
    _ if group == 'U' || group == 'V' => None
    '=' => Some(Exact)
    'P' | 'S' | 'E' => Some(Near)
    'p' | 's' | 'e' | 'd' | 'b' | 'w' | 'i' | 'r' => Some(Other)
    _ => None
  }
}

///|
/// Categories are disjoint. An annotation with no reliable destination
/// must not enter either the numerator or denominator of exact matches.
#derive(ToJson)
priv struct Counts {
  mut count : Int32
  mut exact : Int32
  mut near_only : Int32
  mut other : Int32
  mut held : Int32
  mut failed : Int32
  mut placed_unknown : Int32
  mut bypassed : Int32
  mut partial : Int32
  mut extra : Int32
  mut shifted : Int32
  mut wrong_page : Int32
}

///|
fn Counts::zero() -> Counts {
  {
    count: 0,
    exact: 0,
    near_only: 0,
    other: 0,
    held: 0,
    failed: 0,
    placed_unknown: 0,
    bypassed: 0,
    partial: 0,
    extra: 0,
    shifted: 0,
    wrong_page: 0,
  }
}

///|
fn Counts::accumulate(self : Counts, value : Outcome, raw : UInt16) -> Unit {
  self.count += 1
  match value {
    Exact => self.exact += 1
    Near => self.near_only += 1
    Other => self.other += 1
    Held => self.held += 1
    Unlabelled => self.placed_unknown += 1
    Bypassed => self.bypassed += 1
    Failed => self.failed += 1
  }
  // Diagnostics overlap the near/other counts.
  match raw {
    'P' | 'p' | 'h' | 'H' => self.partial += 1
    'E' | 'e' => self.extra += 1
    'S' | 's' => self.shifted += 1
    'w' => self.wrong_page += 1
    _ => ()
  }
}

///|
/// Paired differences count gains and losses even if one cancels out
/// the other on a given paper. Papers are not interchangeable with notes.
#derive(ToJson)
priv struct Change {
  mut gained : Int32
  mut lost : Int32
  mut held_to_exact : Int32
  mut exact_to_held : Int32
  mut new_mismatches : Int32
  mut fixed_mismatches : Int32
  mut ahead : Int32
  mut tied : Int32
  mut behind : Int32
  mut most_gain : Int32
  mut most_loss : Int32
}

///|
fn Change::zero() -> Change {
  {
    gained: 0,
    lost: 0,
    held_to_exact: 0,
    exact_to_held: 0,
    new_mismatches: 0,
    fixed_mismatches: 0,
    ahead: 0,
    tied: 0,
    behind: 0,
    most_gain: 0,
    most_loss: 0,
  }
}

///|
fn Change::compare(self : Change, old : Outcome, now : Outcome) -> Unit {
  if now == Exact && old != Exact {
    self.gained += 1
    if old == Held {
      self.held_to_exact += 1
    }
  }
  if old == Exact && now != Exact {
    self.lost += 1
    if now == Held {
      self.exact_to_held += 1
    }
  }
  let before = old == Near || old == Other
  let after = now == Near || now == Other
  if !before && after {
    self.new_mismatches += 1
  }
  if before && now == Exact {
    self.fixed_mismatches += 1
  }
}

///|
fn Change::sheet(self : Change, delta : Int32) -> Unit {
  if delta > 0 {
    self.ahead += 1
    self.most_gain = if delta > self.most_gain { delta } else { self.most_gain }
  } else if delta < 0 {
    self.behind += 1
    self.most_loss = if -delta > self.most_loss {
      -delta
    } else {
      self.most_loss
    }
  } else {
    self.tied += 1
  }
}

///|
#derive(ToJson)
priv struct Summary {
  mut papers : Int32
  mut marks : Int32
  printed : Counts
  joined : Counts
  primary : Counts
  editorial : Counts
  unknown : Counts
  veto : Counts
  difference : Change
}

///|
struct Study {
  used : Map[String, Bool]
  sum : Summary
}

///|
#export_name("newStudy")
pub fn new_study() -> Study {
  {
    used: Map([]),
    sum: {
      papers: 0,
      marks: 0,
      printed: Counts::zero(),
      joined: Counts::zero(),
      primary: Counts::zero(),
      editorial: Counts::zero(),
      unknown: Counts::zero(),
      veto: Counts::zero(),
      difference: Change::zero(),
    },
  }
}

///|
/// Each aligned column represents exactly one annotation. Validate the
/// entire record first, so a bad last cell cannot poison a running count.
fn Study::accumulate(
  self : Study,
  id : String,
  kinds : String,
  previous : String,
  current : String,
) -> Bool {
  let n = kinds.length()
  let s = self.sum
  if id == "" ||
    id.length() > 96 ||
    self.used.contains(id) ||
    n < 1 ||
    n > 200000 ||
    previous.length() != n ||
    current.length() != n ||
    s.marks > 1000000000 - n {
    return false
  }
  for i in 0..<n {
    match kinds[i] {
      'P' | 'J' | 'E' | 'U' | 'V' => ()
      _ => return false
    }
    if outcome(kinds[i], previous[i]) is None ||
      outcome(kinds[i], current[i]) is None {
      return false
    }
  }
  let before = s.primary.count
  let mut delta = 0
  for i in 0..<n {
    let kind = kinds[i]
    let old = outcome(kind, previous[i]).unwrap()
    let now = outcome(kind, current[i]).unwrap()
    let bucket = match kind {
      'P' => s.printed
      'J' => s.joined
      'E' => s.editorial
      'U' => s.unknown
      _ => s.veto
    }
    bucket.accumulate(now, current[i])
    if kind == 'P' || kind == 'J' {
      s.primary.accumulate(now, current[i])
      s.difference.compare(old, now)
      if old == Exact {
        delta -= 1
      }
      if now == Exact {
        delta += 1
      }
    }
  }
  self.used[id] = true
  s.marks += n
  s.papers += 1
  if s.primary.count > before {
    s.difference.sheet(delta)
  }
  true
}

///|
#export_name("addPaper")
pub fn add_paper(
  study : Study,
  id : String,
  kinds : String,
  base : String,
  current : String,
) -> Bool {
  study.accumulate(id, kinds, base, current)
}

///|
#export_name("summary")
pub fn summary(s : Study) -> String {
  @json.ToJson::to_json(s.sum).stringify()
}
