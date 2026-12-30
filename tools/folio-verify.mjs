// Compare a fresh run of folio_compare.py against the published classifications.
// The grader reopens the PDFs. This check independently verifies identity, order,
// completeness and the three recorded decisions for every simulated mark.
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {packRows} from "../_build/js/release/build/study/study.js";

const dir = process.env.PF_LAB;
assert(dir && path.isAbsolute(dir), "Set PF_LAB to an absolute experiment directory.");
const args = process.argv.slice(2);
const pdf = args.includes("--pdf");
const column = args.includes("--column");
const margin = column || args.includes("--margin");
const quotation = margin || args.includes("--quotation");
const proof = quotation || args.includes("--proof");
const press = proof || args.includes("--press");
const ink = press || args.includes("--ink");
const reflow = ink || args.includes("--reflow");
const names = args.filter(s => !["--pdf","--reflow","--ink","--press","--proof","--quotation","--margin","--column"].includes(s));
assert(names.length <= 1);
const method = names[0] ?? (column ? "pfcolumn12" : margin ? "pfparagraph11" : quotation ? "pfpages" : proof ? "pfproof9" : press ? "pfpress" : ink ? "pfanchor8" : reflow ? "pflift" : "pfreadback");
const jobs = [];
const profiles = new Map(reflow ? [
  ...(column ? [["pfcolumn12","column"]] : []),
  ...(margin ? [["pfparagraph11","margin"]] : []),
  ...(quotation ? [["pfpages","pages"]] : []),
  ...(proof ? [["pfproof9","proof"]] : []),
  ...(press ? [["pfpress","peer"]] : []),
  ...(ink ? [["pfanchor7","draft"],["pfanchor8","anchor"]] : []),
  ["pfreadback", "base"], ["pfpara", "reader"], ["pfleaf", "final"], ["pfrank","rank"], ["pflift","lift"], ["gamma", "gamma"],
] : [
  ["pfreadback", "reader"], ["pfproofread", "interim"],
  ["pfcitation", "prior"], ["gamma", "gamma"],
]);
const profile = profiles.get(method);
assert(profile, "Choose a method from " + [...profiles.keys()].join(", "));
const packet = column ? (await import("./folio-column.mjs")).data :
  margin ? (await import("./folio-margin.mjs")).data :
  quotation ? (await import("./folio-quotation.mjs")).data :
  proof ? (await import("./folio-proof.mjs")).data :
  press ? (await import("./folio-press.mjs")).data :
  ink ? (await import("./folio-ink.mjs")).data :
  reflow ? (await import("./folio-transfer.mjs")).data :
  JSON.parse(fs.readFileSync(new URL("../docs/folio/marks.json", import.meta.url), "utf8"));
assert.equal(packet.format, column ? "pageferry-column-1" : margin ? "pageferry-margin-1" : quotation ? "pageferry-quotation-1" : proof ? "pageferry-proof-1" : press ? "pageferry-press-1" : ink ? "pageferry-ink-1" : reflow ? "pageferry-transfer-1" : "pageferry-recount-1");
const papers = new Map(packet.papers.map(p => [p.key, p]));
assert.equal(papers.size, packet.papers.length);
const sha = data => createHash("sha256").update(data).digest("hex");
const file = (...parts) => fs.readFileSync(path.join(dir, ...parts));
const read = (...parts) => JSON.parse(file(...parts).toString("utf8"));
const options = ["controls.json", "plan.json", "recovery.json"].filter(
  name => fs.existsSync(path.join(dir, name)));
assert.equal(options.length, 1, "Use a separate directory for each study arm.");
const manifest = read(options[0]);
const controls = options[0] === "controls.json";
const recovery = options[0] === "recovery.json";
const choices = controls ? manifest : recovery ? manifest.pairs : manifest.choices;

let runs = 0, marks = 0, skipped = 0, fragments = 0, unavailable = 0, unavailableMarks = 0;
for (const [key, choice] of Object.entries(choices)) {
  assert.match(key, /^(?:f[abcdefghijklmnopqrstu]\d{2}|p[cdelmxyz]\d{3})$/);
  const p = papers.get(key);
  const prep = controls ? choice : read("prepared", key + ".json");
  if (reflow && !p && Object.hasOwn(packet.excluded, key)) {
    assert(!recovery && !controls, key);
    const why=packet.excluded[key];
    if(press && /^http(?:404|410|500)$/.test(why)){
      assert.equal(prep.status,"missing",key);
      assert.equal(read("exceptions",key+".json").status,why,key);
    }else assert.equal(why,prep.status,key);
    skipped++;
    continue;
  }
  assert(p, key + " is outside this study.");
  if (!controls && prep.status !== "ok") {
    assert(!recovery && (p.supplement || p.large), key + " is missing from the main results.");
    skipped++;
    continue;
  }
  assert.equal(typeof p[profile], "string", key + " was not tested with " + method);
  assert.equal(recovery, Boolean(p.supplement), key + " has a different preparation path.");
  const source = (...parts) => file("pairs", key, ...parts);
  const seal = source("lock.json");
  assert.equal(sha(seal), prep.lock, key);
  const lock = JSON.parse(seal.toString("utf8"));
  assert.equal(lock.personal, false);
  assert.equal(lock.n, p.kinds.length, key);
  assert.equal(sha(source("truth.json")), lock.gold, key);
  const ids = ["old.pdf", "new.pdf"].map(name => sha(source(name)));
  assert.deepEqual(ids, lock.input_sha256, key);
  assert.equal(sha(ids.join("")), p.inputs, key + " uses different input PDFs.");

  const retry = reflow && p[profile + "All"] === "#".repeat(lock.n);
  const engine = retry ? method + "solo" : method;
  const output = name => file("outputs", engine, key, name);
  const run = JSON.parse(output("run.json").toString("utf8"));
  assert(run.ok === true && run.tool === engine && run.key === key, key);
  if (retry) {
    const first = name => file("outputs", method, key, name);
    const failed = JSON.parse(first("run.json").toString("utf8"));
    assert.equal(failed.ok, false);
    assert.equal(failed.tool, method);
    assert.equal(failed.key, key);
    assert.equal(failed.qa, run.qa);
    assert.deepEqual(failed.input_sha256, ids);
    assert.equal(failed.out["run.log"], sha(first("run.log")));
    assert.match(first("run.log").toString("utf8"), /writeCopy/);
    assert.equal(run.supplement, sha(first("run.json")));
    assert.equal(run.mode, "automatic only");
    assert.deepEqual(Object.keys(run.out).sort(), ["positions.json", "raw.pdf"]);
    unavailable++;
    unavailableMarks += lock.n;
  }
  if (profile !== "gamma") assert.equal(run.qa, packet.readers[profile], key);
  assert.deepEqual(run.input_sha256, ids, key);
  assert(Object.keys(run.out).length > 0);
  for (const [name, digest] of Object.entries(run.out)) {
    assert.match(name, /^[A-Za-z0-9_-]+\.(?:pdf|json)$/);
    assert.equal(sha(output(name)), digest, key);
  }

  // The adapter checks which files actually exist. The absent output is
  // accounted as unavailable above and excluded from the decision count.
  const actual = retry ? {...p, [profile + "All"]: ".".repeat(lock.n)} : p;
  if (pdf) {
    jobs.push({paper: actual, profile, source: path.join(dir, "pairs", key),
      output: path.join(dir, "outputs", engine, key)});
    continue;
  }
  const score = read("scores", engine, key + ".json");
  assert(score.state === "ok" && score.pair === key && score.tool === engine, key);
  const tails = profile === "gamma" ? 0 : reflow ? (p.fragments?.[profile] ?? 0) : (p.extraFragments ?? 0);
  assert.deepEqual(score.issues, tails ? {second_unmapped_Highlight: tails} : {}, key);
  if (tails) {
    const positions = JSON.parse(output("positions.json").toString("utf8"));
    assert.equal(positions.filter(x => x.opts?.[0]?.to?.tail).length, tails, key);
  }
  const packed = packRows(key, engine, JSON.stringify(score.rows));
  assert(packed, key + " has invalid, duplicate or incomplete rows.");
  assert.deepEqual(JSON.parse(packed), {
    kinds: p.kinds, automatic: p[profile],
    alternative: p[profile + (profile === "gamma" ? "Plain" : "Top")],
    all_suggestions: actual[profile + "All"],
  }, key + " differs from the published outcomes.");
  fragments += tails;
  marks += lock.n;
  runs++;
}
if (pdf) {
  const {verifyCopies} = await import("./folio-grids.mjs");
  const result = await verifyCopies(jobs);
  result.empty -= unavailable;
  result.decisions -= unavailableMarks;
  console.log({method, ...result, skipped, unavailable, unavailableMarks});
} else {
  assert(runs > 0);
  console.log({method, runs, marks, decisions: 3 * marks - unavailableMarks,
    fragments, skipped, unavailable, unavailableMarks});
}
if (skipped) console.log("Check published exclusions and any separate supplements.");
