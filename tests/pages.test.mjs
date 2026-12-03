// Snapshot test: the text of /resume/ and /recruiters/ as built from the record.
// A record edit that changes the generated wording shows up as a diff in
// tests/snapshots/, to review in the PR. Run `pnpm build` first; to accept a
// change, run `UPDATE=1 pnpm test` and commit the snapshots.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const text = (html) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, "")
    .replace(/<\/(p|div|li|h[1-6]|section|header|footer|tr|ul|ol|title)>|<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
    .join("\n") + "\n";

for (const page of ["resume", "recruiters"]) {
  test(`/${page}/ text matches its snapshot`, () => {
    const built = text(readFileSync(`dist/${page}/index.html`, "utf8"));
    const file = `tests/snapshots/${page}.txt`;
    if (process.env.UPDATE || !existsSync(file)) writeFileSync(file, built);
    assert.equal(built, readFileSync(file, "utf8"));
  });
}
