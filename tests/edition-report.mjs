// Offline checks for the per-group comparison, independent of the reader tests.
import assert from "node:assert/strict";
import {mkdirSync, readFileSync} from "node:fs";
import {createRequire} from "node:module";
import path from "node:path";
import {pathToFileURL} from "node:url";

const {chromium} = createRequire(path.resolve("package.json"))("playwright");
const [site, dir] = process.argv.slice(2);
const root = path.resolve(site, "proof");
const counts = JSON.parse(readFileSync("docs/review-0.13.0/placement/summary.json", "utf8"));
const methods = ["baseline", "experiment", "candidate", "gamma", "plain"];
mkdirSync(dir, {recursive:true});
const browser = await chromium.launch({channel:process.env.PF_BROWSER || "chrome", headless:true});
const errors = [];
try {
  for (const locale of ["zh", "en"]) {
    const file = locale === "zh" ? "compare.html" : "compare.en.html";
    const url = pathToFileURL(path.join(root, file)).href + "#reader2";
    const page = await browser.newPage({offline:true, acceptDownloads:true});
    page.on("pageerror", e => errors.push(String(e)));
    page.on("request", req => { if (/^https?:/i.test(req.url())) errors.push(req.url()); });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const select = page.locator("#r2group");
    const choices = await select.locator("option").evaluateAll(ns => ns.map(n => n.value));
    assert.equal(choices[0], "fresh");
    assert.deepEqual([...choices].sort(), Object.keys(counts).sort());
    assert.ok(!(await page.locator("body").innerText()).includes("\uFFFD"));
    assert.equal(await page.locator("#outcome table").count(), 1);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({width, height:900});
      for (const key of choices) {
        await select.selectOption(key);
        const stats = counts[key];
        const actual = await page.evaluate(() => {
          const table = document.getElementById("r2results");
          const box = document.getElementById("reader2").getBoundingClientRect();
          return {
            rows:Array.from(table.tBodies[0].rows, r => Array.from(r.cells).slice(1)
              .map(cell => cell.innerText.replaceAll(",", "").trim())),
            overflow:document.documentElement.scrollWidth - innerWidth,
            left:table.getBoundingClientRect().left - box.left,
            right:box.right - table.getBoundingClientRect().right,
            overlap:Array.from(table.querySelectorAll("th,td")).some(c => c.scrollWidth > c.clientWidth + 1),
            note:document.getElementById("r2notes").innerText.trim()
          };
        });
        const expected = methods.filter(m => stats[m]).map(m => stats.known
          ? [stats[m].exact, stats[m].off, stats[m].held, (stats[m].exact * 100 / stats.known).toFixed(2) + "%"].map(String)
          : ["—", "—", "—", "—"]);
        const label = [locale, width, key].join(" ");
        assert.deepEqual(actual.rows, expected, label);
        assert.ok(actual.overflow <= 1 && actual.left >= -1 && actual.right >= -1 && !actual.overlap,
          label + " " + JSON.stringify(actual));
        assert.ok(actual.note.length > 0, label);
      }
      await select.selectOption("fresh");
      await page.locator("#reader2").evaluate(el => el.scrollIntoView());
      await page.screenshot({path:path.join(dir, locale + "-" + width + ".png")});
    }
    const saving = page.waitForEvent("download");
    await page.locator('#reader2 a[download]').click();
    const download = await saving;
    assert.deepEqual(readFileSync(await download.path()), readFileSync(path.join(root, "placement.zip")));
    await page.emulateMedia({media:"print"});
    assert.ok(await page.locator("#r2results").isVisible());
    assert.ok(!(await select.isVisible()));
    await page.pdf({format:"A4", printBackground:true, path:path.join(dir, locale + ".pdf")});
    await page.close();
    console.log(locale, choices.length, "groups at four widths, PDF and evidence download passed");
  }
} finally {
  await browser.close();
}
assert.deepEqual(errors, []);
