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

test("biotech-masters has 39 questions and 11 program types", () => {
  assert.equal(survey.questions.length, 39);
  assert.equal(survey.offerings.length, 11);
});

test("max points match the scoring map", () => {
  const expected = {
    DDD: 24, PHARMACOL: 24, MEDCHEM: 20, PHARMSCI: 20, BIOTECH: 29,
    BIOMED: 23, BIOCHEM: 20, BIZ: 19, BIOLOGY: 16, CHEM: 15, BIOENG: 11,
  };
  for (const [code, max] of Object.entries(expected)) assert.equal(maxPoints(survey, code), max, code);
});

test("no program type scores on both sides of a question", () => {
  for (const q of survey.questions) {
    const both = Object.keys(q.A.points).filter((c) => c in q.B.points);
    assert.deepEqual(both, [], q.id);
  }
});

test("scores use points / max(max points, floor)", () => {
  const byCode = Object.fromEntries(scoreAll(survey, all("A")).map((r) => [r.code, r]));
  // Pharmacology, all A: 14 of 24 points.
  assert.equal(byCode.PHARMACOL.points, 14);
  assert.equal(byCode.PHARMACOL.percent, 58);
  // Biology, all A: 2 of 16 points.
  assert.equal(byCode.BIOLOGY.percent, 13);
  // A floor above max points lowers the score: Biology 2 of 30.
  const floored = structuredClone(survey);
  floored.scoring.minimumMaxPoints = 30;
  assert.equal(scoreAll(floored, all("A")).find((r) => r.code === "BIOLOGY").percent, 7);
});

test("results are ranked and limited to showTop, with reasons", () => {
  const top = topMatches(survey, all("B"));
  assert.equal(top.length, survey.scoring.showTop);
  for (let i = 1; i < top.length; i++) assert.ok(top[i - 1].percent >= top[i].percent);
  assert.ok(top[0].reasons.length > 0 && top[0].reasons.length <= survey.scoring.reasonsPerMatch);
});

test("hidden matches are left out", () => {
  const copy = structuredClone(survey);
  copy.offerings.find((o) => o.code === "PHARMACOL").active = false;
  assert.ok(!scoreAll(copy, all("A")).some((r) => r.code === "PHARMACOL"));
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
