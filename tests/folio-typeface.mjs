// A Type 3 test glyph with a narrow advance and a two-character mapping.
import {PDFName} from "pdf-lib";

export function ligature(d,p){
  const c=d.context;
  const map=c.register(c.stream([
    "/CIDInit /ProcSet findresource begin","12 dict begin","begincmap",
    "/CIDSystemInfo << /Registry (PageFerry) /Ordering (Unicode) /Supplement 0 >> def",
    "/CMapName /FinalDoubleF def","/CMapType 2 def",
    "1 begincodespacerange","<00> <FF>","endcodespacerange",
    "1 beginbfchar","<41> <00660066>","endbfchar",
    "endcmap","CMapName currentdict /CMap defineresource pop","end","end",
  ].join("\n")));
  const strokes=[
    "20 0 155 17 re f 54 0 65 520 re f",
    "54 516 m 54 720 293 755 293 624 c 232 550 242 745 144 650 c 118 624 119 565 119 505 c f",
    "12 413 239 35 re f",
  ].join("\n");
  const ff=c.register(c.stream("380 0 0 -10 580 740 d1\nq\n"+strokes+
    "\n1 0 0 1 261 0 cm\n"+strokes+"\nQ\n"));
  const face=c.register(c.obj({Type:"Font",Subtype:"Type3",Name:"Ff",
    FontBBox:[0,-10,580,740],FontMatrix:[.001,0,0,.001,0,0],FirstChar:65,LastChar:65,
    CharProcs:{ff},Encoding:{Type:"Encoding",Differences:[65,"ff"]},
    Resources:{},Widths:[380],ToUnicode:map}));
  p.node.setFontDictionary(PDFName.of("Ff"),face);
}
