///|
#export_name("prepare")
pub fn prepare(json : String) -> @core.Book? {
  let book : @core.Book = @json.from_json(@json.parse(json)) catch {
    _ => return None
  }
  if book.check() {
    Some(book)
  } else {
    None
  }
}

///|
#export_name("valid")
pub fn valid(book : @core.Book?) -> Bool {
  book is Some(_)
}

///|
#export_name("resolve")
pub fn resolve(
  a : @core.Book?,
  b : @core.Book?,
  page : Int32,
  left : Int32,
  right : Int32,
) -> String {
  match (a, b) {
    (Some(old), Some(newer)) =>
      @json.ToJson::to_json(
        @core.locate(old, newer, { page, start: left, end: right, }),
      ).stringify()
    _ => "null"
  }
}

///|
#export_name("selectGlyphs")
pub fn select_glyphs(
  g : FixedArray[Double],
  areas : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.select_glyphs(g, areas)).stringify()
}

///|
#export_name("quadPoints")
pub fn quad_points(
  g : FixedArray[Double],
  start : Int32,
  end : Int32,
) -> String {
  @json.ToJson::to_json(@core.new_quads(g, start, end)).stringify()
}

///|
#export_name("comparison")
pub fn comparison(a : String, b : String) -> String {
  @json.ToJson::to_json(@core.compare_text(a, b)).stringify()
}

///|
#export_name("section")
pub fn section(
  book : @core.Book?,
  page : Int32,
  start : Int32,
  end : Int32,
) -> String {
  match book {
    Some(b) => b.caption({ page, start, end, })
    None => ""
  }
}

///|
#export_name("reconcile")
pub fn reconcile(input : String) -> String {
  let claims : Array[@core.Claim] = @json.from_json(@json.parse(input)) catch {
    _ => return "null"
  }
  @json.ToJson::to_json(@core.reconcile(claims)).stringify()
}

///|
#export_name("noteBounds")
pub fn note_bounds(view : FixedArray[Double], x : Double, y : Double) -> String {
  @json.ToJson::to_json(@core.note_bounds(view, x, y)).stringify()
}

///|
#export_name("reversible")
pub fn reversible(g : FixedArray[Double], start : Int32, end : Int32) -> Bool {
  @core.reversible(g, start, end)
}

///|
#export_name("frame")
pub fn frame(
  book : @core.Book?,
  page : Int32,
  start : Int32,
  end : Int32,
) -> String {
  match book {
    Some(b) =>
      match b.frame({ page, start, end, }) {
        Some(s) => @json.ToJson::to_json(s).stringify()
        None => "null"
      }
    None => "null"
  }
}

///|
#export_name("boundaries")
pub fn boundaries(
  a : @core.Book?,
  b : @core.Book?,
  page : Int32,
  start : Int32,
  end : Int32,
) -> String {
  match (a, b) {
    (Some(x), Some(y)) =>
      @json.ToJson::to_json(
        @core.boundary_evidence(x, { page, start, end, }, y),
      ).stringify()
    _ => "[]"
  }
}

///|
#export_name("inspectNotes")
pub fn inspect_notes(input : String, as_markdown : Bool) -> String {
  let source : @core.SourceNotes = @json.from_json(@json.parse(input)) catch {
    _ => return ""
  }
  if as_markdown {
    @core.notes_markdown(source)
  } else {
    @json.ToJson::to_json(@core.inventory(source)).stringify()
  }
}
