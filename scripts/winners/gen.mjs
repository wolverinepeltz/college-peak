// Writes data.h for winners.c from one survey file.
// Usage: node scripts/winners/gen.mjs SURVEY-NAME
import { readFileSync, writeFileSync } from "node:fs";
import { maxPoints } from "../../docs/scoring.js";

const name = process.argv[2];
if (!name) throw new Error("Usage: node scripts/winners/gen.mjs SURVEY-NAME");
const survey = JSON.parse(readFileSync(new URL(`../../docs/surveys/${name}.json`, import.meta.url), "utf8"));
const offerings = survey.offerings.filter((o) => o.active !== false);
const floor = survey.scoring?.minimumMaxPoints ?? 10;
const Q = survey.questions.length;
if (Q > 62) throw new Error("Too many questions to check every combination.");
const maxP = Math.max(...offerings.map((o) => maxPoints(survey, o.code))) + 1;
// Same rounding as the page: Math.round(points / den * 100), with exact integers.
const pct = offerings.map((o) => {
  const den = Math.max(maxPoints(survey, o.code), floor);
  return Array.from({ length: maxP }, (_, p) => Math.floor((200 * p + den) / (2 * den)));
});
const side = (s) => survey.questions.map((q) => offerings.map((o) => q[s].points?.[o.code] || 0));
const arr = (rows) => rows.map((r) => `{${r.join(",")}}`).join(",");
writeFileSync(
  new URL("data.h", import.meta.url),
  `#define N ${offerings.length}\n#define Q ${Q}\n#define MAXP ${maxP}\n` +
    `static const int PCT[N][MAXP]={${arr(pct)}};\n` +
    `static const int PA[Q][N]={${arr(side("A"))}};\n` +
    `static const int PB[Q][N]={${arr(side("B"))}};\n` +
    `static const char* CODES[N]={${offerings.map((o) => JSON.stringify(o.code)).join(",")}};\n` +
    `static const char* QIDS[Q]={${survey.questions.map((q) => JSON.stringify(q.id)).join(",")}};\n`,
);
console.log(`${name}: ${Q} questions, ${offerings.length} active offerings, ${2 ** Q} answer combinations.`);
