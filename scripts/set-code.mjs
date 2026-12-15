// Usage: npm run set-code -- SURVEY-NAME NEWCODE
// Example: npm run set-code -- biotech-masters K7PX2QMR
// Saves the new access code's fingerprint (SHA-256) in docs/surveys/SURVEY-NAME.json.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { hashCode } from "../docs/scoring.js";

const [name, code] = process.argv.slice(2);
if (!name || !/^[a-z0-9-]+$/.test(name) || !code || code.trim().length < 6) {
  console.error("Usage: npm run set-code -- SURVEY-NAME NEWCODE   (code at least 6 characters)");
  process.exit(1);
}
const file = new URL(`../docs/surveys/${name}.json`, import.meta.url);
if (!existsSync(file)) {
  console.error(`No survey file at docs/surveys/${name}.json`);
  process.exit(1);
}
const survey = JSON.parse(readFileSync(file, "utf8"));
survey.accessCodeHash = await hashCode(code);
writeFileSync(file, JSON.stringify(survey, null, 2) + "\n");
console.log(`Access code for ${name} updated. Commit docs/surveys/${name}.json to make it live.`);
