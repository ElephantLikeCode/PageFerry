// A second path that does not load previous scores. Python only decodes
// local PDF objects. MoonBit rebuilds the ordered glyph selections.
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import {beginCopies, inspectSheet, finishCopies} from "../_build/js/release/build/study/study.js";

export async function verifyCopies(jobs, progress) {
  assert(jobs.length > 0);
  const script = fileURLToPath(new URL("../tests/benchmark/folio_rectangles.py", import.meta.url));
  const child = spawn(process.env.PF_PYTHON || "python", [script],
    {stdio: ["pipe", "pipe", "inherit"], windowsHide: true});
  const closed = new Promise(resolve => {
    child.on("error", e => resolve(e));
    child.stdin.on("error", e => resolve(e));
    child.on("close", code => resolve(code));
  });
  const lines = createInterface({input: child.stdout, crlfDelay: Infinity});
  let count = 0, book, next = 0, pages = 0, marks = 0, copies = 0, empty = 0;
  try {
    // Each job has already been checked against the input and output digests.
    child.stdin.end(jobs.map(j => JSON.stringify([j.paper.key, j.source, j.output]) + "\n").join(""));
    for await (const line of lines) {
      assert(count < jobs.length);
      const {paper: p, profile} = jobs[count];
      const [event, value, a, b, c] = JSON.parse(line);
      if (event === "pair") {
        assert.equal(book, undefined);
        assert.equal(value, p.key);
        assert.equal(b.length, p.kinds.length);
        assert(Number.isSafeInteger(a) && a > 0 && a <= 50000);
        const kinds = {joined:"J", printed:"P", editorial:"E", unknown:"U", veto:"V"};
        assert.equal(b.map(t => kinds[t.kind]).join(""), p.kinds);
        book = beginCopies(a, JSON.stringify(b));
        assert(book, p.key + " rejected targets");
        for (const mode of [0, 1]) {
          if (c.includes(mode)) copies++;
          else {
            assert.match(p[profile + (mode ? "All" : "")], /^\.+$/, p.key + " lost a PDF");
            empty++;
          }
        }
        pages += a;
        next = 0;
      } else if (event === "page") {
        assert(book && value === next++);
        assert(a.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000));
        assert(inspectSheet(book, value, Int32Array.from(a), Float64Array.from(b),
          JSON.stringify(c)), p.key + " rejected page " + value);
      } else {
        assert(event === "done" && book && value === p.key);
        const columns = finishCopies(book);
        assert(columns, p.key + " incomplete readback");
        assert.deepEqual(JSON.parse(columns), {
          automatic: p[profile], all_suggestions: p[profile + "All"],
          unassigned: 0, second_unassigned: profile === "gamma" ? 0 :
            (p.fragments?.[profile] ?? p.extraFragments ?? 0),
        }, p.key + " " + profile + " differs from the original classification");
        book = undefined;
        marks += p.kinds.length;
        count++;
        progress?.(count, jobs.length, marks);
      }
    }
    const exit = await closed;
    if (exit instanceof Error) throw exit;
    assert.equal(exit, 0, "Check PF_PYTHON and the pinned PyMuPDF installation.");
    assert.equal(count, jobs.length, "Missing PDF pair");
    return {pairs: count, copies, empty, sourcePages: pages, decisions: 2 * marks};
  } finally {
    lines.close();
    if (child.exitCode == null) child.kill();
  }
}
