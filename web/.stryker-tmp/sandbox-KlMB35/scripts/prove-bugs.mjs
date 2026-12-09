// @ts-nocheck
// Proves the component tests catch every planted bug in src/lib/bugs.ts:
// the suite must pass with no bug switched on, and fail with each one on.
// Prints which tests caught each bug. Exits 1 if any bug slips through.
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const src = readFileSync(new URL("../src/lib/bugs.ts", import.meta.url), "utf8");
const bugs = [...src.matchAll(/^\s+"([a-z-]+)",/gm)].map((m) => m[1]);
const out = mkdtempSync(join(tmpdir(), "prove-bugs-"));

function run(name) {
  const file = join(out, `${name || "clean"}.json`);
  const r = spawnSync("npx", ["vitest", "run", "--reporter=json", `--outputFile=${file}`], {
    env: { ...process.env, VITE_BUGS: name },
    encoding: "utf8",
  });
  const report = JSON.parse(readFileSync(file, "utf8"));
  const failed = report.testResults.flatMap((f) => f.assertionResults.filter((a) => a.status === "failed").map((a) => a.fullName));
  return { code: r.status, failed };
}

const clean = run("");
if (clean.code !== 0) {
  console.error("The suite fails with no bug switched on:\n  " + clean.failed.join("\n  "));
  process.exit(1);
}
console.log("| Planted bug | Caught by |\n| --- | --- |");
let missed = 0;
for (const b of bugs) {
  const r = run(b);
  if (r.failed.length === 0) missed++;
  console.log(`| ${b} | ${r.failed.length ? r.failed.length + " tests, e.g. " + r.failed[0] : "MISSED"} |`);
}
console.log(missed ? `\n${missed} planted bug(s) were not caught.` : `\nAll ${bugs.length} planted bugs were caught.`);
process.exit(missed ? 1 : 0);
