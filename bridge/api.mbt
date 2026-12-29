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

///|
#export_name("pairSurfaces")
pub fn pair_surfaces(before : String, after : String) -> String {
  let left : Array[String] = @json.from_json(@json.parse(before)) catch {
    _ => return "[]"
  }
  let right : Array[String] = @json.from_json(@json.parse(after)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.pair_surfaces(left, right)).stringify()
}

///|
#export_name("orderedSurfaces")
pub fn ordered_surfaces(before : String, after : String) -> String {
  let left : Array[String] = @json.from_json(@json.parse(before)) catch {
    _ => return "[]"
  }
  let right : Array[String] = @json.from_json(@json.parse(after)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.ordered_surfaces(left, right)).stringify()
}

///|
#export_name("separateRuns")
pub fn separate_runs(
  g : FixedArray[Double],
  areas : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.separate_runs(g, areas)).stringify()
}

///|
#export_name("coveredRuns")
pub fn covered_runs(
  g : FixedArray[Double],
  areas : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.covered_runs(g, areas)).stringify()
}

///|
#export_name("lineNumberColumn")
pub fn line_number_column(
  grid : FixedArray[Double],
  box : FixedArray[Double],
  sequence : String,
) -> Bool {
  let rows : Array[Int32] = @json.from_json(@json.parse(sequence)) catch {
    _ => return false
  }
  @core.line_number_column(grid, box, rows)
}

///|
#export_name("referenceNeighbors")
pub fn reference_neighbors(before : String, after : String) -> String {
  let left : Array[String] = @json.from_json(@json.parse(before)) catch {
    _ => return "[]"
  }
  let right : Array[String] = @json.from_json(@json.parse(after)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.reference_neighbors(left, right)).stringify()
}

///|
#export_name("isolatedScans")
pub fn isolated_scans(
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.isolated_scans(before, after)).stringify()
}

///|
#export_name("editedBox")
pub fn edited_box(
  data : String,
  line : Int32,
  start : Int32,
  end : Int32,
) -> String {
  let input : @core.FieldPair = @json.from_json(@json.parse(data)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.edited_box(input, line, start, end)).stringify()
}

///|
#export_name("insertedLeaves")
pub fn inserted_leaves(before : String, after : String) -> String {
  let left : Array[String] = @json.from_json(@json.parse(before)) catch {
    _ => return "[]"
  }
  let right : Array[String] = @json.from_json(@json.parse(after)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.inserted_leaves(left, right)).stringify()
}

///|
#export_name("repeatedEdit")
pub fn repeated_edit(before : String, after : String) -> String {
  let left : Array[String] = @json.from_json(@json.parse(before)) catch {
    _ => return "[]"
  }
  let right : Array[String] = @json.from_json(@json.parse(after)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.repeated_edit(left, right)).stringify()
}

///|
#export_name("pageOwnership")
pub fn page_ownership(data : String, flags : String) -> String {
  let claims : Array[@core.Claim] = @json.from_json(@json.parse(data)) catch {
    _ => return "null"
  }
  let physical : Array[Bool] = @json.from_json(@json.parse(flags)) catch {
    _ => return "null"
  }
  @json.ToJson::to_json(@core.page_ownership(claims, physical)).stringify()
}

///|
#export_name("printedSections")
pub fn printed_sections(before : String, after : String) -> String {
  let left : Array[@core.PrintedSection] = @json.from_json(@json.parse(before)) catch {
    _ => return "[]"
  }
  let right : Array[@core.PrintedSection] = @json.from_json(@json.parse(after)) catch {
    _ => return "[]"
  }
  @json.ToJson::to_json(@core.printed_sections(left, right)).stringify()
}

///|
#export_name("layerTranslation")
pub fn layer_translation(
  points : FixedArray[Double],
  width : Double,
  height : Double,
) -> String {
  @json.ToJson::to_json(@core.layer_translation(points, width, height)).stringify()
}

///|
#export_name("layerEvidence")
pub fn layer_evidence(
  marked : FixedArray[Byte],
  stripped : FixedArray[Byte],
  clean : FixedArray[Byte],
  preview : FixedArray[Byte],
) -> String {
  @json.ToJson::to_json(@core.layer_evidence(marked, stripped, clean, preview)).stringify()
}

///|
#export_name("mountedSheet")
pub fn mounted_sheet(
  size : FixedArray[Double],
  boxes : FixedArray[Double],
  before : FixedArray[Double],
  after : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.mounted_sheet(size, boxes, before, after)).stringify()
}

///|
#export_name("mountedPoints")
pub fn mounted_points(
  params : FixedArray[Double],
  path : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.mounted_points(params, path)).stringify()
}

///|
#export_name("selectionOutline")
pub fn selection_outline(
  fill : Bool,
  quad : FixedArray[Double],
  rect : FixedArray[Double],
  path : FixedArray[Double],
) -> Bool {
  @core.selection_outline(fill, quad, rect, path)
}

///|
#export_name("penWindow")
pub fn pen_window(
  size : FixedArray[Double],
  points : FixedArray[Double],
) -> String {
  @json.ToJson::to_json(@core.pen_window(size, points)).stringify()
}

///|
#export_name("splineTrace")
pub fn spline_trace(
  samples : FixedArray[Double],
  curve : FixedArray[Double],
  rect : FixedArray[Double],
) -> Bool {
  @core.spline_trace(samples, curve, rect)
}

///|
#export_name("markerBand")
pub fn marker_band(
  mode : Int32,
  q : FixedArray[Double],
  rect : FixedArray[Double],
  data : FixedArray[Double],
) -> Bool {
  @core.marker_band(mode, q, rect, data)
}

///|
#export_name("printedBreak")
pub fn printed_break(
  g : FixedArray[Double],
  left : Int32,
  dash : Int32,
  right : Int32,
  before : Int32,
  after : Int32,
) -> Bool {
  @core.printed_break(g, left, dash, right, before, after)
}
