///|
/// A weaker proposal can happen to name the exact coordinates occupied
/// by an independently identified page. Resolve a collision ONLY when
/// all the other sources are tied, none is confirmed and the winner has
/// a unique physical counterpart. Never decide between two owners.
/// Keep all vetoes from the ordinary reconciliation.
pub fn page_ownership(
  claims : Array[Claim],
  physical : Array[Bool],
) -> Array[Review] {
  let result = reconcile(claims)
  if physical.length() != claims.length() {
    return result
  }
  let owner : Map[String, String] = Map([])
  for i, c in claims {
    let r = result[i]
    if !physical[i] ||
      c.status != "same" ||
      c.reason == "" ||
      r.risks.length() != 1 ||
      r.risks[0] != "collision" ||
      !c.exact ||
      c.dest == "" ||
      c.source == "" {
      continue
    }
    match owner.get(c.dest) {
      None => owner[c.dest] = c.source
      Some(who) => if who != c.source { owner[c.dest] = "" }
    }
  }
  for i, c in claims {
    guard owner.get(c.dest) is Some(uid) else { continue }
    if uid == "" || !c.exact {
      continue
    }
    if uid == c.source {
      // Two different marks on one quotation are allowed only if each
      // independently passed the same tests.
      if !physical[i] ||
        c.status != "same" ||
        result[i].risks.length() != 1 ||
        result[i].risks[0] != "collision" {
        owner[c.dest] = ""
      }
      continue
    }
    if physical[i] ||
      c.status != "review" ||
      !c.risks.contains("tie") ||
      c.risks
      .iter()
      .any(f => {
        f != "claimed" &&
        f != "tie" &&
        f != "weak" &&
        f != "short" &&
        f != "many" &&
        f != "scope"
      }) ||
      c.duplicate ||
      c.incomplete ||
      c.uncertain ||
      !c.equivalent {
      owner[c.dest] = ""
    }
  }
  for i, c in claims {
    guard owner.get(c.dest) is Some(uid) else { continue }
    if uid != "" &&
      physical[i] &&
      c.source == uid &&
      c.exact &&
      c.status == "same" &&
      result[i].risks.length() == 1 &&
      result[i].risks[0] == "collision" {
      result[i] = {
        status: "same",
        reason: "page_owner",
        risks: [],
        batch: true,
        preselect: true,
      }
    }
  }
  result
}
