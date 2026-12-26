///|
/// Device-independent reconciliation after parsing both books. Batches are
/// evaluated before the first choice, so reordering the review list cannot
/// change which distinct sources compete for a target.
#derive(FromJson)
pub(all) struct Claim {
  source : String
  dest : String
  status : String
  reason : String
  exact : Bool
  uncertain : Bool
  incomplete : Bool
  equivalent : Bool
  duplicate : Bool
  risks : Array[String]
}

///|
#derive(ToJson)
pub(all) struct Review {
  status : String
  reason : String
  risks : Array[String]
  batch : Bool
  preselect : Bool
}

///|
fn add_flag(flags : Array[String], reason : String) -> Unit {
  if !flags.contains(reason) {
    flags.push(reason)
  }
}

///|
/// Never promote a provisional result. Only demote it when the PDF layer has
/// evidence against a transfer. Range identity includes physical page, start
/// and end. Duplicate marks on the same original span can coexist.
pub fn reconcile(claims : Array[Claim]) -> Array[Review] {
  let first : Map[String, String] = Map([])
  let contested : Map[String, Bool] = Map([])
  for c in claims {
    if c.dest == "" || c.source == "" || !c.exact {
      continue
    }
    match first.get(c.dest) {
      None => first[c.dest] = c.source
      Some(id) => if id != c.source { contested[c.dest] = true }
    }
  }
  let result : Array[Review] = []
  for c in claims {
    let mut status = c.status
    let mut reason = c.reason
    let flags = c.risks.copy()
    if c.dest != "" {
      if c.duplicate {
        add_flag(flags, "duplicate")
      }
      if contested.contains(c.dest) {
        add_flag(flags, "collision")
      }
      if c.uncertain {
        add_flag(flags, "geometry")
      }
      if c.incomplete {
        add_flag(flags, "partial_index")
      }
      if c.exact && !c.equivalent {
        add_flag(flags, "typography")
      }
    }
    if c.status == "same" {
      if !c.exact || c.dest == "" || c.source == "" {
        add_flag(flags, "bounds")
      }
      if !flags.is_empty() {
        reason = if c.duplicate { "duplicate" } else { flags[0] }
        status = if c.dest == "" { "missing" } else { "review" }
      }
    }
    // Preserve the search result as a lead without treating a reused
    // passage outside the anchors or a tie as the default destination.
    let needs_choice = reason == "outside" ||
      reason == "removed" ||
      reason == "tie" ||
      flags.contains("removed") ||
      flags.contains("outside") ||
      flags.contains("tie")
    if needs_choice && status == "same" {
      status = "review"
    }
    result.push({
      status,
      reason,
      risks: flags,
      batch: status == "same" && flags.is_empty(),
      preselect: c.dest != "" && !needs_choice,
    })
  }
  result
}

///|
/// Derive the note footprint from a user's chosen PDF point. Includes the
/// CropBox offset; never insert the icon outside a narrow or rotated page.
pub fn note_bounds(
  view : FixedArray[Double],
  x : Double,
  y : Double,
) -> Array[Double] {
  if view.length() != 4 {
    return []
  }
  let l = view[0]
  let b = view[1]
  let r = view[2]
  let t = view[3]
  // Positive range comparisons reject NaNs too.
  if !(x >= l && x <= r && y >= b && y <= t && r > l && t > b) {
    return []
  }
  let side = (r - l).min(t - b).min(20.0)
  let u = (x - side / 2.0).max(l).min(r - side)
  let v = (y - side / 2.0).max(b).min(t - side)
  [u, v, u + side, v + side]
}
