import { checkAnswers, hashCode, summaryText, topMatches, validateSurvey } from "./scoring.js";
import { isRemembered, remember, setUpForget } from "./access.js";

const $ = (id) => document.getElementById(id);
const screens = ["screen-code", "screen-questions", "screen-email", "screen-results"];

let survey = null;
let answers = {};
let index = 0;
let email = "";

function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  window.scrollTo(0, 0);
}

// The survey comes from the link: ?s=biotech-masters loads surveys/biotech-masters.json.
function surveyName() {
  const name = new URLSearchParams(window.location.search).get("s") || "";
  return /^[a-z0-9-]+$/.test(name) ? name : "";
}

function loadFailed(message) {
  $("load-error").textContent = message;
  $("load-error").hidden = false;
  $("screen-code").hidden = true;
}

async function load() {
  const name = surveyName();
  if (!name) {
    await showHome();
    return;
  }
  $("home-link").hidden = false;
  try {
    const res = await fetch(`surveys/${name}.json`, { cache: "no-store" });
    if (!res.ok) {
      loadFailed("We couldn't find that survey. Please check the link your advisor sent you.");
      return;
    }
    survey = await res.json();
    const problems = validateSurvey(survey);
    if (problems.length) throw new Error(problems.join("\n"));
    $("title").textContent = survey.title;
    document.title = survey.title;
    $("brand").textContent = survey.brand || "";
    $("brand").hidden = !survey.brand;
    $("intro").textContent = survey.intro || "";
  } catch (err) {
    console.error(err);
    loadFailed("The survey didn't load. Refresh the page to try again.");
  }
}

// 0. Home page: the site root, with no ?s=, lists the surveys in home.json.
// Links must be this site's own survey links, like ?s=name or priorities.html?s=name.
const HOME_LINK = /^(\?s=|priorities\.html\?s=)[a-z0-9-]+$/;

async function showHome() {
  $("screen-code").hidden = true;
  try {
    const res = await fetch("home.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`home.json: ${res.status}`);
    const home = await res.json();
    $("title").textContent = home.title || "Surveys";
    document.title = home.brand ? `${home.brand} ${home.title || "Surveys"}` : home.title || "Surveys";
    $("brand").textContent = home.brand || "";
    $("brand").hidden = !home.brand;
    $("home-intro").textContent = home.intro || "";
    const list = $("home-list");
    list.replaceChildren();
    for (const item of home.surveys || []) {
      if (!item.title || !HOME_LINK.test(item.link || "")) continue;
      const li = document.createElement("li");
      li.className = "card";
      const a = document.createElement("a");
      a.href = item.link;
      a.className = "home-title";
      a.textContent = item.title;
      li.append(a);
      if (item.description) {
        const p = document.createElement("p");
        p.className = "home-desc";
        p.textContent = item.description;
        li.append(p);
      }
      list.append(li);
    }
    $("screen-home").hidden = false;
  } catch (err) {
    console.error(err);
    loadFailed("This link is missing the survey name. Please use the full link your advisor sent you.");
  }
}

// 1. Access code. This is a light gate: the code's fingerprint is in survey.json.
function startSurvey() {
  $("code-error").hidden = true;
  answers = {};
  index = 0;
  renderQuestion();
  show("screen-questions");
}

$("code-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!survey) return;
  const ok = (await hashCode($("code-input").value)) === survey.accessCodeHash;
  if (!ok) {
    $("code-error").textContent = "That code didn't work. Check it and try again.";
    $("code-error").hidden = false;
    return;
  }
  remember(survey.accessCodeHash);
  $("forget").hidden = false;
  startSurvey();
});

// A link can carry the code, like ?s=biotech-masters&code=ABC123. A matching code skips the code screen.
// A code entered once in this browser is remembered, so the code screen is skipped on later visits.
async function codeFromLink() {
  if (!survey) return;
  const code = new URLSearchParams(window.location.search).get("code");
  if (!code) {
    if (isRemembered(survey.accessCodeHash)) startSurvey();
    return;
  }
  if ((await hashCode(code)) === survey.accessCodeHash) {
    remember(survey.accessCodeHash);
    $("forget").hidden = false;
    startSurvey();
  } else {
    $("code-input").value = code;
    $("code-error").textContent = "The code in this link didn't work. Check it and try again.";
    $("code-error").hidden = false;
  }
}

// 2. Questions
function renderQuestion() {
  const q = survey.questions[index];
  const total = survey.questions.length;
  $("intro").hidden = index !== 0;
  $("progress-text").textContent = `Question ${index + 1} of ${total}`;
  $("progress-bar").style.width = `${(index / total) * 100}%`;
  $("q-title").textContent = q.title;
  $("q-prompt").textContent = q.prompt;
  for (const side of ["A", "B"]) {
    const btn = $(`choice-${side}`);
    btn.querySelector(".text").textContent = q[side].text;
    btn.setAttribute("aria-pressed", answers[q.id] === side ? "true" : "false");
  }
  $("back").hidden = index === 0;
}

for (const side of ["A", "B"]) {
  $(`choice-${side}`).addEventListener("click", () => {
    answers[survey.questions[index].id] = side;
    if (index < survey.questions.length - 1) {
      index += 1;
      renderQuestion();
    } else {
      show("screen-email");
      $("email-input").focus();
    }
  });
}

$("back").addEventListener("click", () => {
  if (index > 0) {
    index -= 1;
    renderQuestion();
  }
});

// 3. Email
$("email-back").addEventListener("click", () => {
  index = survey.questions.length - 1;
  renderQuestion();
  show("screen-questions");
});

$("email-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const value = $("email-input").value.trim();
  if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(value)) {
    $("email-error").textContent = "Please enter a valid email address.";
    $("email-error").hidden = false;
    return;
  }
  const problem = checkAnswers(survey, answers);
  if (problem) {
    $("email-error").textContent = problem;
    $("email-error").hidden = false;
    return;
  }
  $("email-error").hidden = true;
  email = value;
  renderResults();
  show("screen-results");
});

// 4. Results
function renderResults() {
  const matches = topMatches(survey, answers);
  const list = $("results");
  list.replaceChildren();
  for (const m of matches) {
    const li = document.createElement("li");
    const head = document.createElement("div");
    head.className = "result-head";
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = m.name;
    const pct = document.createElement("span");
    pct.className = "pct";
    pct.textContent = `${m.percent}%`;
    head.append(name, pct);
    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("div");
    fill.style.width = `${Math.min(m.percent, 100)}%`;
    bar.append(fill);
    li.append(head, bar);
    if (m.note) {
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = m.note;
      li.append(note);
    }
    if (m.reasons.length) {
      const why = document.createElement("p");
      why.className = "why";
      why.textContent = `Why: ${m.reasons.join("; ")}`;
      li.append(why);
    }
    list.append(li);
  }

  const summary = summaryText(survey, answers, matches, email);
  const params = new URLSearchParams();
  params.set("cc", email);
  params.set("subject", `${survey.title} results`);
  params.set("body", summary);
  // URLSearchParams writes spaces as "+", which mail apps show literally, so use %20.
  $("send").href = `mailto:${survey.advisorEmail}?${params.toString().replace(/\+/g, "%20")}`;
  $("send-note").textContent = `This opens your email app with your results addressed to ${survey.advisorEmail}, with a copy to you. Press Send there to send it.`;
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      $("copy-note").textContent = "Copied. You can paste your results into any message.";
    } catch {
      $("copy-note").textContent = "Your browser blocked copying. Use the Send button instead.";
    }
  };
}

$("restart").addEventListener("click", () => {
  answers = {};
  index = 0;
  email = "";
  $("email-input").value = "";
  $("copy-note").textContent = "";
  renderQuestion();
  show("screen-questions");
});

// Link back to the home page. Answers aren't saved, so ask first when a survey is part way done.
$("home-link").addEventListener("click", (e) => {
  const started = Object.keys(answers).length > 0 && $("screen-results").hidden;
  if (started && !window.confirm("Go back to all surveys? Your answers so far won't be saved.")) e.preventDefault();
});

setUpForget($("forget"));
load().then(codeFromLink);
