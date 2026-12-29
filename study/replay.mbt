///|
/// Read one method's three scored rows per annotation. Text and PDF
/// files stay with the independent grader. The fields used here also
/// work on its unmodified grade_one output.
#derive(FromJson(fields(track(rename="method"))))
priv struct Mark {
  id : String
  pair : String
  kind : String
  track : String
  positive : Bool
  result : String
  near : Bool
}

///|
fn Mark::group(self : Mark) -> String? {
  match self.kind {
    "printed" if self.positive => Some("P")
    "joined" if self.positive => Some("J")
    "editorial" if self.positive => Some("E")
    "unknown" if !self.positive => Some("U")
    "veto" if !self.positive => Some("V")
    _ => None
  }
}

///|
fn Mark::code(self : Mark) -> String? {
  let near = self.near
  match self.result {
    "exact" if near => Some("=")
    "partial" => Some(if near { "P" } else { "p" })
    "extra" => Some(if near { "E" } else { "e" })
    "shift" => Some(if near { "S" } else { "s" })
    _ if near => None
    "defer" => Some(".")
    "failed" => Some("#")
    "page" => Some("w")
    "blank" => Some("b")
    "invalid" => Some("i")
    "duplicate" => Some("r")
    "disjoint" => Some("d")
    "unsafe" | "placed_unknown" if self.kind == "unknown" => Some("?")
    "unsafe" if self.kind == "veto" => Some("!")
    _ => None
  }
}

///|
fn case_number(id : String, pair : String) -> Int32? {
  let label = pair + "/case-"
  if id.length() != label.length() + 4 || !id.has_prefix(label[:]) {
    return None
  }
  let mut n = 0
  for i in label.length()..<id.length() {
    let d = id[i].to_int() - 48
    if d < 0 || d > 9 {
      return None
    }
    n = 10 * n + d
  }
  if n == 0 {
    None
  } else {
    Some(n - 1)
  }
}

///|
#derive(ToJson)
priv struct Columns {
  kinds : String
  automatic : String
  alternative : String
  all_suggestions : String
}

///|
/// Return the same compact representation for a new experiment.
/// Index by note ID, never by output order. Missing, duplicate, unknown
/// and inconsistent records reject the entire comparison.
#export_name("packRows")
pub fn pack_rows(pair : String, engine : String, data : String) -> String {
  if pair == "" ||
    pair.length() > 48 ||
    engine == "" ||
    engine.length() > 64 ||
    data.length() > 32000000 {
    return ""
  }
  let rows : Array[Mark] = @json.from_json(@json.parse(data)) catch {
    _ => return ""
  }
  if rows.length() == 0 || rows.length() % 3 != 0 || rows.length() > 29997 {
    return ""
  }
  let n = rows.length() / 3
  let kinds = FixedArray::make(n, "")
  let table = FixedArray::make(n * 3, "")
  let other = engine + (if engine == "gamma" { "_plain" } else { "_top" })
  let all = engine + "_all"
  for row in rows {
    if row.pair != pair {
      return ""
    }
    guard case_number(row.id, pair) is Some(i) else { return "" }
    if i >= n {
      return ""
    }
    guard row.group() is Some(k) else { return "" }
    guard row.code() is Some(v) else { return "" }
    if outcome(k[0], v[0]) is None || (kinds[i] != "" && kinds[i] != k) {
      return ""
    }
    let col = if row.track == engine {
      0
    } else if row.track == other {
      1
    } else if row.track == all {
      2
    } else {
      return ""
    }
    let at = n * col + i
    if table[at] != "" {
      return ""
    }
    table[at] = v
    kinds[i] = k
  }
  fn part(values : FixedArray[String], base : Int32) -> String {
    let buf = StringBuilder()
    for i in 0..<n {
      buf.write_string(values[base + i])
    }
    buf.to_string()
  }
  let columns : Columns = {
    kinds: part(kinds, 0),
    automatic: part(table, 0),
    alternative: part(table, n),
    all_suggestions: part(table, 2 * n),
  }
  @json.ToJson::to_json(columns).stringify()
}
