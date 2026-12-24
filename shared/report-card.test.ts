// Runs every case in report-card.test-cases.json against score(). Usage: npm test
// Answers use option positions starting at 0. The owner-path cases are unchanged
// from the reference implementation's test-cases.json (that path wasn't touched
// when the controller path was cut to 5 graded questions); the controller-path
// cases were hand-computed against the new weights — see report-card.ts's header.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { score, gradeOrNull, type Answers } from "./report-card.ts";

interface TestCase {
  name: string;
  answers: Answers;
  grade: string | null;
  score?: number;
  areas?: Record<string, string>;
  fixes?: string[];
}

const here = path.dirname(fileURLToPath(import.meta.url));
const casesPath = path.join(here, "report-card.test-cases.json");
const cases: TestCase[] = JSON.parse(readFileSync(casesPath, "utf8"));

let passed = 0;

for (const tc of cases) {
  const r = score(tc.answers);
  const grade = gradeOrNull(r);

  assert.equal(grade, tc.grade, `[${tc.name}] expected grade ${tc.grade}, got ${grade}`);

  if (tc.grade !== null) {
    assert.equal(r.pct, tc.score, `[${tc.name}] expected score ${tc.score}, got ${r.pct}`);

    const areas = Object.fromEntries(r.cats.map((c) => [c.n, c.p >= 85 ? "A" : c.p >= 70 ? "B" : c.p >= 55 ? "C" : c.p >= 40 ? "D" : "F"]));
    assert.deepEqual(areas, tc.areas, `[${tc.name}] expected areas ${JSON.stringify(tc.areas)}, got ${JSON.stringify(areas)}`);

    const fixes = r.weak.slice(0, 2).map((w) => w.q.fix![0]);
    assert.deepEqual(fixes, tc.fixes, `[${tc.name}] expected fixes ${JSON.stringify(tc.fixes)}, got ${JSON.stringify(fixes)}`);
  }

  passed++;
  console.log(`ok - ${tc.name}`);
}

console.log(`\n${passed}/${cases.length} report-card test cases passed`);
