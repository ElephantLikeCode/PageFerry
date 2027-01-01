///|
#export_name("handoverStart")
pub fn start(objects : Int32) -> @record.Ledger {
  @record.Ledger::new(objects)
}

///|
fn number(s : @record.Outcome) -> Int32 {
  match s {
    Unresolved => 0
    LeftInSource => 1
    Verbatim => 2
    Amended => 3
    Inconsistent => -1
  }
}

///|
#export_name("handoverAdd")
pub fn add(
  ledger : @record.Ledger,
  ordinal : Int32,
  action : Int32,
  author : String,
  original : String,
  proposed : String,
  target : Int32,
  by : String,
  saved : String,
  actual : Int32,
  objects : Int32,
) -> Int32 {
  let result = @record.classify(
    action, author, original, proposed, target, by, saved, actual,
  )
  let index = ledger.append(ordinal, author, result, objects)
  if index < 0 {
    -1
  } else {
    index * 4 + number(result)
  }
}

///|
#export_name("handoverSeal")
pub fn seal(ledger : @record.Ledger, n : Int32) -> Bool {
  ledger.seal(n)
}

///|
#export_name("handoverCount")
pub fn count(ledger : @record.Ledger, bucket : Int32, kind : Int32) -> Int32 {
  ledger.count(
    bucket,
    match kind {
      0 => Unresolved
      1 => LeftInSource
      2 => Verbatim
      3 => Amended
      _ => Inconsistent
    },
  )
}
