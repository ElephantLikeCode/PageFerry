///|
/// Headings that justify showing a suspected change of source. This
/// evidence cannot be used to approve a candidate or a batch.
pub struct ListChange {
  entering_reply : Bool
  before : Array[@reading.ReviewHeading]
  after : Array[@reading.ReviewHeading]
}

///|
/// A printed "References" can belong to a report or to the copy of
/// that report inside a reply. Both lists have the same inner heading.
/// Keep the usual section lookup empty. Only a change in the
/// surrounding response heading should send the reader to the pages.
pub fn Chapters::compare_lists(
  self : Chapters,
  page : Int32,
  line : Int32,
  next : Chapters,
  target_page : Int32,
  target_line : Int32,
) -> ListChange? {
  let before = self.outline.reviewer_list(page, line)
  if before.is_empty() {
    return None
  }
  let after = next.outline.reviewer_list(target_page, target_line)
  if after.is_empty() {
    return None
  }
  let a = self.preceding(page, line)
  let b = next.preceding(target_page, target_line)
  match (a, b) {
    (None, Some(reply)) => {
      after.insert(0, reply)
      Some({ entering_reply: true, before, after, })
    }
    (Some(reply), None) => {
      before.insert(0, reply)
      Some({ entering_reply: false, before, after, })
    }
    _ => None
  }
}
