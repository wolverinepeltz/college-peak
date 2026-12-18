// Logic for the priorities page, kept apart from the page so it can be tested.
// Question types: "single" (pick one), "multi" (pick any, or up to "max"), "rate" (pick one from ratingScale).

export function optionsFor(data, q) {
  return q.type === "rate" ? data.ratingScale : q.options;
}

export function validatePriorities(data) {
  const problems = [];
  for (const key of ["title", "advisorEmail", "accessCodeHash"]) {
    if (!data[key]) problems.push(`Missing ${key}.`);
  }
  if (!Array.isArray(data.questions) || !data.questions.length) problems.push("No questions.");
  const ids = new Set();
  for (const q of data.questions || []) {
    if (!q.id || ids.has(q.id)) problems.push(`Question id "${q.id}" is missing or repeated.`);
    ids.add(q.id);
    if (!["single", "multi", "rate"].includes(q.type)) problems.push(`${q.id}: type must be single, multi or rate.`);
    if (!q.title || !q.prompt) problems.push(`${q.id}: needs a title and a prompt.`);
    const opts = q.type === "rate" ? data.ratingScale : q.options;
    if (q.max !== undefined && (q.type !== "multi" || !Number.isInteger(q.max) || q.max < 1)) problems.push(`${q.id}: max only works on a multi question and must be a whole number of 1 or more.`);
    if (q.columns !== undefined && ![2, 3].includes(q.columns)) problems.push(`${q.id}: columns must be 2 or 3.`);
    if (!Array.isArray(opts) || opts.length < 2) problems.push(`${q.id}: needs at least 2 options${q.type === "rate" ? " in ratingScale" : ""}.`);
  }
  return problems;
}

// answers: { id: "option text" } for single and rate, { id: ["option", ...] } for multi.
export function isAnswered(q, value) {
  return q.type === "multi" ? Array.isArray(value) && value.length > 0 : typeof value === "string" && value !== "";
}

export function summaryText(data, answers, email) {
  const lines = [`${data.title}`, `From: ${email}`, ""];
  data.questions.forEach((q, i) => {
    const v = answers[q.id];
    const shown = q.type === "multi" ? (v || []).join("; ") : v || "(no answer)";
    lines.push(`${i + 1}. ${q.title}: ${shown}`);
  });
  return lines.join("\n");
}
