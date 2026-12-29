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
const names = args.filter(s => s !== "--pdf");
assert(names.length <= 1);
const method = names[0] ?? "pfreadback";
const jobs = [];
const profiles = new Map([
  ["pfreadback", "reader"], ["pfproofread", "interim"],
  ["pfcitation", "prior"], ["gamma", "gamma"],
]);
const profile = profiles.get(method);
assert(profile, "Use pfreadback, pfproofread, pfcitation or gamma.");
const packet = JSON.parse(fs.readFileSync(new URL("../docs/folio/marks.json", import.meta.url), "utf8"));
assert.equal(packet.format, "pageferry-recount-1");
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

let runs = 0, marks = 0, skipped = 0, fragments = 0;
for (const [key, choice] of Object.entries(choices)) {
  assert.match(key, /^(?:f[abcd]\d{2}|p[cdel]\d{3})$/);
  const p = papers.get(key);
  assert(p, key + " is outside this study.");
  const prep = controls ? choice : read("prepared", key + ".json");
  if (!controls && prep.status !== "ok") {
    assert(!recovery && p.supplement, key + " is missing from the main results.");
    skipped++;
    continue;
  }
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

  const output = name => file("outputs", method, key, name);
  const run = JSON.parse(output("run.json").toString("utf8"));
  assert(run.ok === true && run.tool === method && run.key === key, key);
  if (profile !== "gamma") assert.equal(run.qa, packet.readers[profile], key);
  assert.deepEqual(run.input_sha256, ids, key);
  assert(Object.keys(run.out).length > 0);
  for (const [name, digest] of Object.entries(run.out)) {
    assert.match(name, /^[A-Za-z0-9_-]+\.(?:pdf|json)$/);
    assert.equal(sha(output(name)), digest, key);
  }

  if (pdf) {
    jobs.push({paper: p, profile, source: path.join(dir, "pairs", key),
      output: path.join(dir, "outputs", method, key)});
    continue;
  }
  const score = read("scores", method, key + ".json");
  assert(score.state === "ok" && score.pair === key && score.tool === method, key);
  const tails = profile === "gamma" ? 0 : (p.extraFragments ?? 0);
  assert.deepEqual(score.issues, tails ? {second_unmapped_Highlight: tails} : {}, key);
  if (tails) {
    const positions = JSON.parse(output("positions.json").toString("utf8"));
    assert.equal(positions.filter(x => x.opts?.[0]?.to?.tail).length, tails, key);
  }
  const packed = packRows(key, method, JSON.stringify(score.rows));
  assert(packed, key + " has invalid, duplicate or incomplete rows.");
  assert.deepEqual(JSON.parse(packed), {
    kinds: p.kinds, automatic: p[profile],
    alternative: p[profile + (profile === "gamma" ? "Plain" : "Top")],
    all_suggestions: p[profile + "All"],
  }, key + " differs from the published outcomes.");
  fragments += tails;
  marks += lock.n;
  runs++;
}
if (pdf) {
  const {verifyCopies} = await import("./folio-grids.mjs");
  console.log({method, ...await verifyCopies(jobs), skipped});
} else {
  assert(runs > 0);
  console.log({method, runs, marks, decisions: 3 * marks, fragments, skipped});
}
if (skipped) console.log("Check the pagewise supplement separately.");
