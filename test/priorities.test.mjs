import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { isAnswered, summaryText, validatePriorities } from "../docs/priorities-core.js";

const dir = new URL("../docs/priorities/", import.meta.url);
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  test(`${f} is valid`, () => {
    const data = JSON.parse(readFileSync(new URL(f, dir), "utf8"));
    assert.deepEqual(validatePriorities(data), []);
  });
}

test("answers and summary", () => {
  const data = {
    title: "T", advisorEmail: "a@b.co", accessCodeHash: "x", ratingScale: ["Low", "High"],
    questions: [
      { id: "a", type: "single", title: "One", prompt: "p", options: ["X", "Y"] },
      { id: "b", type: "multi", title: "Many", prompt: "p", options: ["X", "Y", "Z"] },
      { id: "c", type: "rate", title: "Rate", prompt: "p" },
    ],
  };
  assert.deepEqual(validatePriorities(data), []);
  assert.equal(isAnswered(data.questions[1], []), false);
  assert.equal(isAnswered(data.questions[1], ["X"]), true);
  assert.equal(isAnswered(data.questions[0], undefined), false);
  const text = summaryText(data, { a: "Y", b: ["X", "Z"], c: "High" }, "s@t.co");
  assert.match(text, /1\. One: Y/);
  assert.match(text, /2\. Many: X; Z/);
  assert.match(text, /3\. Rate: High/);
});

test("bad question type is caught", () => {
  const bad = { title: "T", advisorEmail: "a", accessCodeHash: "x", questions: [{ id: "q", type: "scale", title: "t", prompt: "p", options: ["a", "b"] }] };
  assert.ok(validatePriorities(bad).length > 0);
});

test("max only on multi", () => {
  const base = { title: "T", advisorEmail: "a", accessCodeHash: "x", questions: [] };
  const ok = { ...base, questions: [{ id: "m", type: "multi", max: 2, title: "t", prompt: "p", options: ["a", "b", "c"] }] };
  const bad = { ...base, questions: [{ id: "s", type: "single", max: 2, title: "t", prompt: "p", options: ["a", "b"] }] };
  assert.deepEqual(validatePriorities(ok), []);
  assert.ok(validatePriorities(bad).length > 0);
});
