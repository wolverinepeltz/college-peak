import { hashCode } from "./scoring.js";
import { isRemembered, remember, setUpForget } from "./access.js";
import { isAnswered, optionsFor, summaryText, validatePriorities } from "./priorities-core.js";

const $ = (id) => document.getElementById(id);
const screens = ["screen-code", "screen-questions", "screen-email", "screen-results"];
const LETTERS = "ABCDEFGHIJ";

let data = null;
let answers = {};
let index = 0;
let email = "";

function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  window.scrollTo(0, 0);
}

// The page comes from the link: priorities.html?s=masters-priorities loads priorities/masters-priorities.json.
function pageName() {
  const name = new URLSearchParams(window.location.search).get("s") || "";
  return /^[a-z0-9-]+$/.test(name) ? name : "";
}

function loadFailed(message) {
  $("load-error").textContent = message;
  $("load-error").hidden = false;
  $("screen-code").hidden = true;
}

async function load() {
  const name = pageName();
  if (!name) {
    loadFailed("This link is missing the page name. Please use the full link your advisor sent you.");
    return;
  }
  try {
    const res = await fetch(`priorities/${name}.json`, { cache: "no-store" });
    if (!res.ok) {
      loadFailed("We couldn't find that page. Please check the link your advisor sent you.");
      return;
    }
    data = await res.json();
    const problems = validatePriorities(data);
    if (problems.length) throw new Error(problems.join("\n"));
    $("title").textContent = data.title;
    document.title = data.title;
    $("brand").textContent = data.brand || "";
    $("brand").hidden = !data.brand;
    $("intro").textContent = data.intro || "";
  } catch (err) {
    console.error(err);
    loadFailed("The page didn't load. Refresh the page to try again.");
  }
}

// 1. Access code, the same light gate as the match survey.
function start() {
  $("code-error").hidden = true;
  answers = {};
  index = 0;
  renderQuestion();
  show("screen-questions");
}

$("code-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!data) return;
  if ((await hashCode($("code-input").value)) !== data.accessCodeHash) {
    $("code-error").textContent = "That code didn't work. Check it and try again.";
    $("code-error").hidden = false;
    return;
  }
  remember(data.accessCodeHash);
  $("forget").hidden = false;
  start();
});

async function codeFromLink() {
  if (!data) return;
  const code = new URLSearchParams(window.location.search).get("code");
  if (!code) {
    if (isRemembered(data.accessCodeHash)) start();
    return;
  }
  if ((await hashCode(code)) === data.accessCodeHash) {
    remember(data.accessCodeHash);
    $("forget").hidden = false;
    start();
  } else {
    $("code-input").value = code;
    $("code-error").textContent = "The code in this link didn't work. Check it and try again.";
    $("code-error").hidden = false;
  }
}

// 2. Questions
function goNext() {
  if (index < data.questions.length - 1) {
    index += 1;
    renderQuestion();
  } else {
    show("screen-email");
    $("email-input").focus();
  }
}

function renderQuestion() {
  const q = data.questions[index];
  const total = data.questions.length;
  $("intro").hidden = index !== 0;
  $("progress-text").textContent = `Question ${index + 1} of ${total}`;
  $("progress-bar").style.width = `${(index / total) * 100}%`;
  $("q-title").textContent = q.title;
  $("q-prompt").textContent = q.prompt;
  $("q-error").hidden = true;
  const box = $("options");
  box.replaceChildren();
  box.classList.toggle("cols-3", q.columns === 3);
  optionsFor(data, q).forEach((text, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "choice option";
    const tag = document.createElement("span");
    tag.className = q.type === "multi" ? "tag check" : "tag";
    const label = document.createElement("span");
    label.className = "text";
    label.textContent = text;
    btn.append(tag, label);
    const selected = q.type === "multi" ? (answers[q.id] || []).includes(text) : answers[q.id] === text;
    const paint = (on) => {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      tag.textContent = q.type === "multi" ? (on ? "\u2713" : "") : LETTERS[i];
    };
    paint(selected);
    btn.addEventListener("click", () => {
      if (q.type === "multi") {
        const picked = new Set(answers[q.id] || []);
        if (picked.has(text)) picked.delete(text);
        else if (q.max && picked.size >= q.max) {
          $("q-error").textContent = `Pick up to ${q.max}. Tap one you picked to swap it out.`;
          $("q-error").hidden = false;
          return;
        } else picked.add(text);
        answers[q.id] = optionsFor(data, q).filter((o) => picked.has(o));
        paint(picked.has(text));
        $("q-error").hidden = true;
      } else {
        answers[q.id] = text;
        goNext();
      }
    });
    box.append(btn);
  });
  $("next").hidden = q.type !== "multi";
  $("back").hidden = index === 0;
}

$("next").addEventListener("click", () => {
  const q = data.questions[index];
  if (!isAnswered(q, answers[q.id])) {
    $("q-error").textContent = "Pick at least one answer.";
    $("q-error").hidden = false;
    return;
  }
  goNext();
});

$("back").addEventListener("click", () => {
  if (index > 0) {
    index -= 1;
    renderQuestion();
  }
});

// 3. Email
$("email-back").addEventListener("click", () => {
  index = data.questions.length - 1;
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
  const missing = data.questions.findIndex((q) => !isAnswered(q, answers[q.id]));
  if (missing >= 0) {
    $("email-error").textContent = `Question ${missing + 1} has no answer yet. Go back to answer it.`;
    $("email-error").hidden = false;
    return;
  }
  $("email-error").hidden = true;
  email = value;
  renderSummary();
  show("screen-results");
});

// 4. Summary
function renderSummary() {
  const list = $("summary");
  list.replaceChildren();
  for (const q of data.questions) {
    const li = document.createElement("li");
    const head = document.createElement("div");
    head.className = "result-head";
    head.textContent = q.title;
    const v = answers[q.id];
    const p = document.createElement("p");
    p.className = "note";
    p.textContent = q.type === "multi" ? v.join("; ") : v;
    li.append(head, p);
    list.append(li);
  }
  const summary = summaryText(data, answers, email);
  const params = new URLSearchParams();
  params.set("cc", email);
  params.set("subject", `${data.title}: answers`);
  params.set("body", summary);
  $("send").href = `mailto:${data.advisorEmail}?${params.toString().replace(/\+/g, "%20")}`;
  $("send-note").textContent = `This opens your email app with your answers addressed to ${data.advisorEmail}, with a copy to you. Press Send there to send it.`;
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      $("copy-note").textContent = "Copied. You can paste your answers into any message.";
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

$("home-link").hidden = false;
// Link back to the home page. Answers aren't saved, so ask first when a survey is part way done.
$("home-link").addEventListener("click", (e) => {
  const started = Object.keys(answers).length > 0 && $("screen-results").hidden;
  if (started && !window.confirm("Go back to all surveys? Your answers so far won't be saved.")) e.preventDefault();
});

setUpForget($("forget"));
load().then(codeFromLink);
