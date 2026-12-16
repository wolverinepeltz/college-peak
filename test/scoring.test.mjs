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

test("biotech-masters has 36 questions and 35 programs", () => {
  assert.equal(survey.questions.length, 36);
  assert.equal(survey.offerings.length, 35);
});

test("max points match the scoring map", () => {
  const expected = {
    "NEU-MEDCHEM": 11, "MCPHS-MEDCHEM": 12, "STEV-CHEMBIO": 13, "NYU-CHEM": 12, TUF: 14, "GU-PHARM": 12,
    "BU-PHARM": 12, "NEU-PBS": 11, "UML-PHARM": 10, "RUT-PS": 10, "TEM-DDEL": 9, "LIU-PHARMIP": 10,
    "SJU-PS": 13, "CWRU-TPS": 10, "TEM-DD": 15, "DRX-DDD": 12, "JHU-CMM": 13, SIN: 14, "CWRU-BIOCHEM": 12,
    "BU-MCBB": 12, "NYU-BIO": 10, "FOR-BIO": 9, BRA: 14, SYR: 13, "TEM-PSM": 13, "UML-BIO": 9, "DRX-BIO": 9,
    "NEU-BIO": 12, PENN: 11, "UMB-BIO": 12, COL: 11, "JHU-AAP": 8, "GU-BIO": 13, "RUT-MBS": 10, "FOR-BE": 9,
  };
  for (const [code, max] of Object.entries(expected)) assert.equal(maxPoints(survey, code), max, code);
});

test("no program scores on both sides of a question", () => {
  for (const q of survey.questions) {
    const both = Object.keys(q.A.points).filter((c) => c in q.B.points);
    assert.deepEqual(both, [], q.id);
  }
});

test("scores use points / max(max points, 8)", () => {
  const byCode = Object.fromEntries(scoreAll(survey, all("A")).map((r) => [r.code, r]));
  // Tufts, all A: 10 of 14 points.
  assert.equal(byCode.TUF.points, 10);
  assert.equal(byCode.TUF.percent, 71);
  // Fordham Biological Sciences, all A: 2 of 9 points.
  assert.equal(byCode["FOR-BIO"].percent, 22);
  // Johns Hopkins AAP has 8 max points, equal to the floor: 4 of 8.
  assert.equal(byCode["JHU-AAP"].percent, 50);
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
  assert.match(checkAnswers(survey, partial), /Curve or creek/);
  assert.equal(checkAnswers(survey, all("B")), null);
});

test("summary lists matches and answers", () => {
  const answers = all("A");
  const text = summaryText(survey, answers, topMatches(survey, answers), "student@example.com");
  assert.match(text, /Student email: student@example.com/);
  assert.match(text, /1\. .+% match/);
  assert.match(text, /Q36 Product team or mouse model: A/);
});

test("access code check is case and space insensitive", async () => {
  assert.equal(await hashCode(" abc123 "), await hashCode("ABC123"));
  assert.equal((await hashCode("x")).length, 64);
});
