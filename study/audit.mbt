///|
/// Secondary, independent text evidence for uncertain annotations.
/// A matching fingerprint does not make a new ground truth label.
#derive(ToJson)
priv struct Evidence {
  mut agreed : Int32
  mut conflicts : Int32
  mut unresolved : Int32
  mut withheld : Int32
  mut untested : Int32
}

///|
fn Evidence::zero() -> Evidence {
  { agreed: 0, conflicts: 0, unresolved: 0, withheld: 0, untested: 0, }
}

///|
/// One code per U, in ascending annotation order. "-" means this
/// method or cohort has no secondary evidence. An empty string means
/// evidence was collected and no annotations were unlabelled.
fn evidence_ok(labels : String, mode : String, codes : String) -> Bool {
  if codes == "-" {
    return true
  }
  let mut j = 0
  for i in 0..<labels.length() {
    if labels[i] != 'U' {
      continue
    }
    if j >= codes.length() {
      return false
    }
    match (mode[i], codes[j]) {
      ('.', '.') | ('?', '+' | '?' | '!') => ()
      _ => return false
    }
    j += 1
  }
  j == codes.length()
}

///|
fn Evidence::record(self : Evidence, codes : String, n : Int32) -> Unit {
  if codes == "-" {
    self.untested += n
    return
  }
  for i in 0..<codes.length() {
    match codes[i] {
      '+' => self.agreed += 1
      '!' => self.conflicts += 1
      '?' => self.unresolved += 1
      _ => self.withheld += 1
    }
  }
}

///|
/// Columns are exact, near, other, held, and failed. Do not report
/// "held" as an incorrect write, or compare two successful runs by
/// silently dropping a failed export from the denominator.
fn cell_code(code : Outcome) -> Int32 {
  match code {
    Exact => 0
    Near => 1
    Other => 2
    Held => 3
    _ => 4
  }
}

///|
#derive(ToJson)
priv struct Joint {
  cells : FixedArray[Int32]
  left_witness : Evidence
  right_witness : Evidence
  mut papers_with_target : Int32
  mut left_off : Int32
  mut right_off : Int32
  mut left_complete : Int32
  mut right_complete : Int32
}

///|
struct Comparison {
  left : Study
  right : Study
  joint : Joint
}

///|
#export_name("newComparison")
pub fn new_comparison() -> Comparison {
  {
    left: new_study(),
    right: new_study(),
    joint: {
      cells: FixedArray::make(25, 0),
      left_witness: Evidence::zero(),
      right_witness: Evidence::zero(),
      papers_with_target: 0,
      left_off: 0,
      right_off: 0,
      left_complete: 0,
      right_complete: 0,
    },
  }
}

///|
/// Validate both columns and witnesses before touching any counters.
/// The right hand side receives paired deltas relative to the left.
#export_name("comparePaper")
pub fn compare_paper(
  book : Comparison,
  key : String,
  labels : String,
  left : String,
  right : String,
  left_witness : String,
  right_witness : String,
) -> Bool {
  let n = labels.length()
  if n < 1 ||
    n > 200000 ||
    left.length() != n ||
    right.length() != n ||
    !evidence_ok(labels, left, left_witness) ||
    !evidence_ok(labels, right, right_witness) ||
    !book.right.accumulate(key, labels, left, right) {
    return false
  }
  // Same key, length and labels. Both studies have identical key sets.
  guard book.left.accumulate(key, labels, left, left) else {
    abort("comparison lost alignment")
  }
  let joint = book.joint
  let mut n_unknown = 0
  let mut n_primary = 0
  let mut off_a = false
  let mut off_b = false
  let mut full_a = true
  let mut full_b = true
  for i in 0..<n {
    if labels[i] == 'U' {
      n_unknown += 1
    }
    if labels[i] != 'J' && labels[i] != 'P' {
      continue
    }
    n_primary += 1
    let a = cell_code(outcome(labels[i], left[i]).unwrap())
    let b = cell_code(outcome(labels[i], right[i]).unwrap())
    joint.cells[5 * a + b] += 1
    off_a = off_a || a == 1 || a == 2
    off_b = off_b || b == 1 || b == 2
    full_a = full_a && a == 0
    full_b = full_b && b == 0
  }
  if n_primary > 0 {
    joint.papers_with_target += 1
    if off_a {
      joint.left_off += 1
    }
    if off_b {
      joint.right_off += 1
    }
    if full_a {
      joint.left_complete += 1
    }
    if full_b {
      joint.right_complete += 1
    }
  }
  joint.left_witness.record(left_witness, n_unknown)
  joint.right_witness.record(right_witness, n_unknown)
  true
}

///|
#derive(ToJson)
priv struct Audit {
  left : Summary
  right : Summary
  joint : Joint
}

///|
#export_name("comparisonReport")
pub fn comparison_report(book : Comparison) -> String {
  let out : Audit = {
    left: book.left.sum,
    right: book.right.sum,
    joint: book.joint,
  }
  @json.ToJson::to_json(out).stringify()
}
