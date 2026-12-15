// Scoring for the program match survey. Runs in the browser (and in the tests).
// All rules come from survey.json, so nothing here needs to change
// when questions, options, programs or points change.
// If a server step is added later (for example, to email results automatically),
// it can import this same file so the scoring stays in one place.

/**
 * Check the survey file for mistakes. Returns a list of problems (empty if fine).
 */
export function validateSurvey(survey) {
  const problems = [];
  if (!survey || !Array.isArray(survey.questions) || !Array.isArray(survey.offerings)) {
    return ["survey.json must have a 'questions' list and an 'offerings' list."];
  }
  const codes = new Set();
  for (const o of survey.offerings) {
    if (!o.code || !o.name) problems.push(`An offering is missing its code or name: ${JSON.stringify(o)}`);
    if (codes.has(o.code)) problems.push(`Offering code ${o.code} is listed twice.`);
    codes.add(o.code);
  }
  const ids = new Set();
  for (const q of survey.questions) {
    if (!q.id) problems.push(`A question is missing its id: ${q.title || q.prompt}`);
    if (ids.has(q.id)) problems.push(`Question id ${q.id} is used twice.`);
    ids.add(q.id);
    for (const side of ["A", "B"]) {
      const opt = q[side];
      if (!opt || !opt.text) {
        problems.push(`Question ${q.id} is missing option ${side} or its text.`);
        continue;
      }
      for (const [code, pts] of Object.entries(opt.points || {})) {
        if (!codes.has(code)) problems.push(`Question ${q.id} option ${side} gives points to unknown offering code ${code}.`);
        if (typeof pts !== "number" || pts < 0) problems.push(`Question ${q.id} option ${side} has a bad point value for ${code}: ${pts}`);
      }
    }
  }
  if (!/^[0-9a-f]{64}$/.test(survey.accessCodeHash || "")) {
    problems.push("accessCodeHash is missing or not a SHA-256 fingerprint. Set it with: npm run set-code -- SURVEY-NAME NEWCODE");
  }
  if (!survey.title) problems.push("The survey needs a title.");
  const s = survey.scoring || {};
  for (const key of ["minimumMaxPoints", "showTop", "reasonsPerMatch"]) {
    if (typeof s[key] !== "number" || s[key] < 0) problems.push(`scoring.${key} must be a number of 0 or more.`);
  }
  return problems;
}

/** Most points an offering can earn: the larger of its A and B points on each question. */
export function maxPoints(survey, code) {
  let total = 0;
  for (const q of survey.questions) {
    total += Math.max(q.A.points?.[code] || 0, q.B.points?.[code] || 0);
  }
  return total;
}

/**
 * Check that every question has an answer of "A" or "B".
 * Returns an error message, or null when the answers are complete.
 */
export function checkAnswers(survey, answers) {
  if (!answers || typeof answers !== "object") return "No answers were sent.";
  for (const q of survey.questions) {
    if (answers[q.id] !== "A" && answers[q.id] !== "B") return `Please answer every question (missing: ${q.title}).`;
  }
  return null;
}

/**
 * Score every active offering.
 * answers: { q1: "A", q2: "B", ... }
 * Returns all active offerings, best match first:
 * [{ code, name, points, maxPoints, percent, reasons: [text, ...] }]
 */
export function scoreAll(survey, answers) {
  const floor = survey.scoring?.minimumMaxPoints ?? 10;
  const reasonLimit = survey.scoring?.reasonsPerMatch ?? 3;
  const results = [];
  for (const o of survey.offerings) {
    if (o.active === false) continue;
    let points = 0;
    const hits = [];
    survey.questions.forEach((q, index) => {
      const opt = q[answers[q.id]];
      const pts = opt?.points?.[o.code] || 0;
      if (pts > 0) {
        points += pts;
        hits.push({ pts, index, reason: opt.reason || opt.text });
      }
    });
    const max = maxPoints(survey, o.code);
    const denominator = Math.max(max, floor);
    const percent = denominator > 0 ? Math.round((points / denominator) * 100) : 0;
    // Strongest reasons first (2-point answers before 1-point), then question order.
    hits.sort((a, b) => b.pts - a.pts || a.index - b.index);
    results.push({
      code: o.code,
      name: o.name,
      note: o.note || "",
      points,
      maxPoints: max,
      percent,
      reasons: hits.slice(0, reasonLimit).map((h) => h.reason),
    });
  }
  results.sort((a, b) => b.percent - a.percent || b.points - a.points || a.name.localeCompare(b.name));
  return results;
}

/** The top matches to show, as set by scoring.showTop. */
export function topMatches(survey, answers) {
  const n = survey.scoring?.showTop ?? 8;
  return scoreAll(survey, answers).slice(0, n);
}

/**
 * Plain-text results summary for copying or emailing to the advisor.
 * Lists the top matches with reasons, then every answer.
 */
export function summaryText(survey, answers, matches, email) {
  const lines = [`${survey.title} results`];
  if (email) lines.push(`Student email: ${email}`);
  lines.push("", "Top matches:");
  matches.forEach((m, i) => {
    lines.push(`${i + 1}. ${m.name}: ${m.percent}% match`);
    if (m.reasons.length) lines.push(`   Why: ${m.reasons.join("; ")}`);
  });
  lines.push("", "My answers:");
  survey.questions.forEach((q, i) => {
    lines.push(`Q${i + 1} ${q.title}: ${answers[q.id]}`);
  });
  return lines.join("\n");
}

/** SHA-256 of the access code (trimmed, upper case), as a hex string. Works in browsers and Node 20+. */
export async function hashCode(code) {
  const clean = String(code || "").trim().toUpperCase();
  const bytes = new TextEncoder().encode(clean);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
