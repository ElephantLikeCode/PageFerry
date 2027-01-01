// Make a two-note reading exercise. Both are genuine PDF highlights.
// These bytes are only sample input. No expected positions are passed to the reader.
import { PDFDocument, PDFName } from "pdf-lib";
import { tidePaper } from "./folio-paper.mjs";
import assert from "node:assert/strict";
const file = await PDFDocument.load(await tidePaper(false),{updateMetadata:false});
const [a,b]=file.getPages();
assert.equal(a.node.Annots().size(),2);
assert.equal(b.node.Annots().size(),3);
const discard=ref=>file.context.delete(ref);
for(const ref of a.node.Annots().asArray())discard(ref);
a.node.delete(PDFName.of("Annots"));
discard(b.node.Annots().get(2));
b.node.Annots().remove(2);
const old=Buffer.from(await file.save({useObjectStreams:false,updateFieldAppearances:false}));
const revised=await tidePaper(true);
process.stdout.write(JSON.stringify([old.toString("base64"),revised.toString("base64")]));
