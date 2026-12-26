///|
#export_name("prepare")
pub fn prepare(json : String) -> @core.Book? {
  let book : @core.Book = @json.from_json(@json.parse(json)) catch { _ => return None }
  if book.check() { Some(book) } else { None }
}

///|
#export_name("valid")
pub fn valid(book : @core.Book?) -> Bool {
  book is Some(_)
}

///|
#export_name("resolve")
pub fn resolve(a : @core.Book?, b : @core.Book?, page : Int32, left : Int32, right : Int32) -> String {
  match (a,b) {
    (Some(old),Some(newer)) => {
      @json.ToJson::to_json(@core.locate(old,newer,{page,start:left,end:right})).stringify()
    }
    _ => "null"
  }
}
