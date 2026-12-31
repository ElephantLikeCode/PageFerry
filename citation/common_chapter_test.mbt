///|
test "a cover before a matching chapter may be unreadable, a gap inside may not" {
  let name = "Part II. Field notes"
  let parent = "Chapter One. West archive"
  let first = plate_titles(4, name + "\nThe water rose at noon.")
  let prior = plate_titles(3, "We checked all the pictures first.")
  let near = plate_titles(2, parent + "\nWe checked the register.")
  let archive = @citation.SpellingBook::new([
    parent + "\nWe checked the register.",
    name,
  ]).unwrap()
  let left : FixedArray[@citation.TitleSheet?] = [first, prior, near, None]
  let same : FixedArray[@citation.TitleSheet?] = [first, prior, near]
  assert_true(@citation.same_lineage(left, same, name) == false)
  assert_eq(
    @citation.common_chapter(archive, left, archive, same, name),
    Some(parent),
  )
  assert_eq(
    @citation.common_chapter(archive, left, archive, [first, prior], name),
    None,
  )
  assert_eq(
    @citation.common_chapter(archive, left, archive, [first, None, near], name),
    None,
  )
  assert_eq(
    @citation.common_chapter(archive, left, archive, [first, near], name),
    None,
  )
  let other = plate_titles(2, "Chapter Two. East archive")
  let changed = plate_titles(3, "Part I. The side passage")
  assert_eq(
    @citation.common_chapter(
      archive,
      left,
      archive,
      [first, prior, other],
      name,
    ),
    None,
  )
  assert_eq(
    @citation.common_chapter(
      archive,
      left,
      archive,
      [first, changed, near],
      name,
    ),
    None,
  )
  let repeat = @citation.SpellingBook::new([parent, name, parent]).unwrap()
  assert_eq(@citation.common_chapter(archive, left, repeat, same, name), None)
  let index = @citation.SpellingBook::new([parent, name, name]).unwrap()
  assert_eq(@citation.common_chapter(index, left, archive, same, name), None)
}

///|
test "a nearby unique chapter does not cancel intervening labels" {
  let title = "Part I. The waterline"
  let chap = "Chapter One. Fieldwork"
  let lead = plate_titles(3, title)
  let older = plate_titles(1, chap)
  let before = plate_titles(2, "Part II. Night watches")
  let after = plate_titles(2, "Part II. Day watches")
  let index = @citation.SpellingBook::new([chap, title]).unwrap()
  assert_eq(
    @citation.common_chapter(
      index,
      [lead, before, older],
      index,
      [lead, before, older],
      title,
    ),
    Some(chap),
  )
  assert_eq(
    @citation.common_chapter(
      index,
      [lead, before, older],
      index,
      [lead, after, older],
      title,
    ),
    None,
  )
  assert_eq(
    @citation.common_chapter(
      index,
      [lead, before, older],
      index,
      [None, after, older],
      title,
    ),
    None,
  )
  assert_eq(@citation.common_chapter(index, [], index, [], title), None)
}
