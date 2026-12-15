// Usage: npm run check            (checks every survey)
//        npm run check -- NAME    (checks one survey and prints each match's max points)
import { readdirSync, readFileSync } from "node:fs";
import { maxPoints, validateSurvey } from "../docs/scoring.js";

const dir = new URL("../docs/surveys/", import.meta.url);
const only = process.argv[2];
const names = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.slice(0, -5))
  .filter((n) => !only || n === only);
if (!names.length) {
  console.error(only ? `No survey named ${only} in docs/surveys.` : "No surveys found in docs/surveys.");
  process.exit(1);
}
let failed = false;
for (const name of names) {
  if (!/^[a-z0-9-]+$/.test(name)) {
    console.error(`${name}: file names may only use lower-case letters, numbers and hyphens.`);
    failed = true;
    continue;
  }
  let survey;
  try {
    survey = JSON.parse(readFileSync(new URL(`${name}.json`, dir), "utf8"));
  } catch (err) {
    console.error(`${name}: not valid JSON (${err.message})`);
    failed = true;
    continue;
  }
  const problems = validateSurvey(survey);
  if (problems.length) {
    console.error(`${name}: problems found\n- ${problems.join("\n- ")}`);
    failed = true;
    continue;
  }
  console.log(`${name}: ${survey.questions.length} questions, ${survey.offerings.length} matches. OK.`);
  if (only) {
    for (const o of survey.offerings) {
      const flag = o.active === false ? " (hidden)" : "";
      console.log(`  ${String(maxPoints(survey, o.code)).padStart(3)} max points  ${o.code}  ${o.name}${flag}`);
    }
  }
}
process.exit(failed ? 1 : 0);
