import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { checkAnswers, hashCode, maxPoints, scoreAll, summaryText, topMatches, validateSurvey } from "../docs/scoring.js";

const dir = new URL("../docs/surveys/", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, dir), "utf8"));
const survey = load("biotech-masters");
const all = (pick) => Object.fromEntries(survey.questions.map((q) => [q.id, pick]));

test("every survey file has no problems", () => {
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    assert.match(f, /^[a-z0-9-]+\.json$/, f);
    assert.deepEqual(validateSurvey(load(f.slice(0, -5))), [], f);
  }
});

test("biotech-masters has 12 questions and 29 programs", () => {
  assert.equal(survey.questions.length, 12);
  assert.equal(survey.offerings.length, 29);
});

test("max points match the scoring map", () => {
  const expected = {
    TUF: 16, "JHU-CMM": 16, "TEM-DD": 15, SIN: 14, "CWRU-BIOCHEM": 12, "NYU-CHEM": 11, "TEM-DDEL": 11,
    "DRX-DDD": 11, "NEU-PBS": 11, "GU-PHARM": 11, PENN: 10, "RUT-PS": 10, "BU-PHARM": 10, "GU-BIO": 10,
    "BU-MCBB": 9, "UML-PHARM": 9, BRA: 9, SYR: 9, "NYU-BIO": 8, COL: 8, "DRX-BIO": 8, "RUT-MBS": 8,
    "NEU-BIO": 8, "CWRU-TPS": 7, "UML-BIO": 6, "TEM-PSM": 5, "FOR-BE": 4, "JHU-AAP": 4, "FOR-BIO": 2,
  };
  for (const [code, max] of Object.entries(expected)) assert.equal(maxPoints(survey, code), max, code);
});

test("scores use points / max(max points, 10)", () => {
  const answers = all("A");
  const byCode = Object.fromEntries(scoreAll(survey, answers).map((r) => [r.code, r]));
  // Tufts, all A: Q1 2 + Q2 2 + Q5 1 + Q6 2 + Q8 1 = 8 of 16.
  assert.equal(byCode.TUF.points, 8);
  assert.equal(byCode.TUF.percent, 50);
  // Fordham Biological Sciences, all A: Q11 1 point, max 2 floored to 10.
  assert.equal(byCode["FOR-BIO"].percent, 10);
  // BU Pharmacology scores on both sides of Q4.
  const b = Object.fromEntries(scoreAll(survey, { ...answers, q4: "B" }).map((r) => [r.code, r]));
  assert.equal(b["BU-PHARM"].points, byCode["BU-PHARM"].points);
});

test("results are ranked and limited to showTop, with reasons", () => {
  const top = topMatches(survey, all("B"));
  assert.equal(top.length, survey.scoring.showTop);
  for (let i = 1; i < top.length; i++) assert.ok(top[i - 1].percent >= top[i].percent);
  assert.ok(top[0].reasons.length > 0 && top[0].reasons.length <= survey.scoring.reasonsPerMatch);
});

test("hidden programs are left out", () => {
  const copy = structuredClone(survey);
  copy.offerings.find((o) => o.code === "TUF").active = false;
  assert.ok(!scoreAll(copy, all("A")).some((r) => r.code === "TUF"));
});

test("every question must be answered", () => {
  const partial = all("A");
  delete partial.q7;
  assert.match(checkAnswers(survey, partial), /Patient or test tube/);
  assert.equal(checkAnswers(survey, all("B")), null);
});

test("summary lists matches and answers", () => {
  const answers = all("A");
  const text = summaryText(survey, answers, topMatches(survey, answers), "student@example.com");
  assert.match(text, /Student email: student@example.com/);
  assert.match(text, /1\. .+% match/);
  assert.match(text, /Q12 City, part 2: A/);
});

test("access code check is case and space insensitive", async () => {
  assert.equal(await hashCode(" abc123 "), await hashCode("ABC123"));
  assert.equal((await hashCode("x")).length, 64);
});
