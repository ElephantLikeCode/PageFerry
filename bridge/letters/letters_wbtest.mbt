///|
test "restrict the proof to presentation forms inside words" {
  for
    w in [
      ("Coﬀee", "Coffee"),
      ("The ﬁrst", "The first"),
      ("reﬂect", "reflect"),
      ("An oﬃce", "An office"),
      ("baﬄed", "baffled"),
      ("ﬁles for oﬃcers", "files for officers"),
    ] {
    inspect(type_ligatures(w.0, w.1), content="true")
    inspect(type_ligatures(w.1, w.0), content="true")
  }
  for
    w in [
      ("ﬁle 10", "file 11"),
      ("ﬁrst", "First"),
      ("ﬁle: ²", "file: 2"),
      ("A ﬁ label", "A fi label"),
      ("① oﬃce", "1 office"),
      ("unit ㎏", "unit kg"),
      ("oﬃce x", "office  x"),
      ("a ﬁ5", "a fi5"),
      ("rate = x", "rate = x"),
      ("ﬁeld 3", "field ³"),
      ("x ﬁle", "x ﬂle"),
      ("x ﬅop", "x stop"),
      ("ﬁnal", "ﬁnal"),
      ("ﬁrst A", "first a"),
    ] {
    inspect(type_ligatures(w.0, w.1), content="false")
  }
}

///|
test "each side of the selection must match independently" {
  let a = "The investigators entered the larger room where a second reader spotted"
  let b = "on the left hand side, near the first of a row of windows facing the lake"
  inspect(printed_wings(a, b, a, b), content="true")
  inspect(printed_wings(a, b, a, "other"), content="false")
  inspect(printed_wings(a, b, "other", b), content="false")
  inspect(printed_wings("same", "same", "same", "same"), content="false")
}
