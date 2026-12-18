# Match Survey

A reusable A-or-B match survey. Each survey is one data file. A student answers a set of A-or-B questions, and the page scores how well each option on your list (programs, colleges, majors, anything) matches their answers. It's a static site: everything runs in the student's browser, served by GitHub Pages from the `docs` folder.

The flow is:

1. The student opens the survey's link and enters its access code.
2. They answer the A-or-B questions, one at a time.
3. They enter their email.
4. They see their top matches, each with a match score and the answers that drove it.
5. They press **Send my results to my advisor**, which opens their own email app with the results addressed to you and a copy to themselves. They press Send there. A **Copy my results** button copies the same summary.

## Survey links

Each survey is a file in `docs/surveys/`, and its link uses the file name:

```
https://<your-username>.github.io/college-peak/?s=biotech-masters
```

loads `docs/surveys/biotech-masters.json`. A link without `?s=` shows a message asking for the full link.

Surveys in this repo:

- `biotech-masters`: 39 questions about the work itself, matching 11 types of master's programs in biotech, bioengineering, pharmacology, chemistry and drug discovery. Each result lists example schools.
- `example`: a 3-question template to copy. Its access code is `EXAMPLE1`.

## Home page

The site root, with no `?s=` in the link, is a home page that lists the surveys in `docs/home.json`:

```
https://<your-username>.github.io/college-peak/
```

To add a survey to it, add an entry to `surveys` in `docs/home.json` with a `title`, a short `description` and its `link`, either `?s=FILE-NAME` for a match survey or `priorities.html?s=FILE-NAME` for a priorities page. Never put an access code in a home page link, since the home page is public. Each link opens to its code screen. `npm test` checks that every link points to a file that exists.

## How scoring works

- Each answer gives points to the matches where that kind of work or setting is possible. The convention is 2 where it's central and 1 where it's available but not the focus, but any whole number works.
- A match's points are the sum from the answers picked.
- Its max points are the sum, across all questions, of the larger of its A and B points.
- Match score = points / the larger of (max points, `minimumMaxPoints`), times 100, rounded. The floor stops a match that only shows up in one or two questions from hitting 100% on a couple of answers.
- The results page shows the top `showTop` matches, each with up to `reasonsPerMatch` reasons, strongest first.

The code in `docs/scoring.js` has no rules of its own. Everything comes from the survey file.

## Adding a new survey

1. Copy `docs/surveys/example.json` to a new file in `docs/surveys/`. The file name becomes the link, so use lower-case letters, numbers and hyphens only, for example `nursing-bsn.json`.
2. Fill in the fields described below.
3. Set its access code (see below).
4. Run `npm run check -- nursing-bsn` to catch mistakes and see each match's max points.
5. Commit the file. The link is `...?s=nursing-bsn` a minute or two later.

You can edit files right on GitHub: open the file, click the pencil icon, then **Commit changes**. Running `npm run check` and `npm run set-code` needs a computer with Node 20 or later and a copy of the repo.

### Survey file fields

| Field | What it is |
| --- | --- |
| `title` | Shown at the top of the page and in the results email. |
| `brand` | Small line above the title, such as your business name. Optional. |
| `intro` | Shown above the first question. |
| `advisorEmail` | Where the Send button addresses the results. |
| `accessCodeHash` | Fingerprint of the access code. Set it with `npm run set-code`. |
| `scoring.minimumMaxPoints` | The floor in the score formula (8 for the biotech survey). |
| `scoring.showTop` | How many matches to show. |
| `scoring.reasonsPerMatch` | How many "Why" reasons to show for each match. |
| `offerings` | The list of things being matched. Each has a short `code`, a `name`, an optional `note` shown under the name, and `active` (set `false` to hide one without deleting it). |
| `questions` | The A-or-B questions, in order. Each has an `id` (unique, like `q1`), a `title`, a `prompt`, and options `A` and `B`. |
| `A` / `B` | Each option has `text` (what the student reads), `reason` (a short phrase shown after "Why:" on the results page) and `points` (offering codes and the points this answer gives them, like `{ "TUF": 2, "SIN": 1 }`). |

## Check that every program can come out on top

`npm run winners -- SURVEY-NAME` tries every combination of A and B answers (2 to the power of the number of questions) and reports, for each active program, how many combinations rank it #1 on its own, with no tie, plus one example set of answers. It fails if any program can never come out on top on its own. It needs `gcc` with OpenMP and runs in C because the counts get large: the 39-question biotech survey has about 549.8 billion combinations and took about 55 minutes on 4 cores.

Last result for `biotech-masters` (Dec 18, 2026): PASS. All 11 program types come out #1 on their own in at least 25.8 billion combinations each. About 5.3% of all combinations end with a tie at #1; the page then orders tied matches by points, then by name.

## Priorities pages

A priorities page is a separate, standalone page that asks what a student wants from a program, beyond the work itself, such as a thesis, length, location or cost. It doesn't score anything. The student answers, enters their email and sends their answers to you, the same way as the match survey.

Each page is a file in `docs/priorities/`, and its link is `priorities.html?s=FILE-NAME`, for example:

```
https://<your-username>.github.io/college-peak/priorities.html?s=masters-priorities
```

It uses the same access-code gate, and a link can carry the code with `&code=`. Its fields are `title`, `brand`, `intro`, `advisorEmail`, `accessCodeHash`, `ratingScale` and `questions`. Each question has an `id`, a `title`, a `prompt` and a `type`:

- `single`: pick one of its `options`. The page moves on as soon as one is picked.
- `multi`: pick any number of its `options`, or up to `max` if the question has one, then press Next. A question with `"columns": 3` shows its answers in three columns on wider screens, for long lists of short answers.
- `rate`: pick one level from `ratingScale`, such as Not important, Somewhat important or Very important.

`npm test` checks every file in `docs/priorities/`. There's no set-code script for these files yet, so copy the `accessCodeHash` from a survey file that uses the same code.

Pages in this repo:

- `masters-priorities`: 11 questions on what matters in a master's program. It uses the same access code as `biotech-masters`.

## Access codes

Each survey has its own access code. The code itself isn't stored, only its SHA-256 fingerprint (`accessCodeHash`). To set or change one, run this and commit the updated survey file:

```
npm run set-code -- biotech-masters NEWCODE
```

To skip the code screen, add the code to the link: `?s=biotech-masters&code=NEWCODE`. Anyone with that link gets in, so share it only with the student.

Once someone enters a correct code, or opens a link with the right code, that browser remembers it and skips the code screen on later visits, for every survey that uses the same code. It keeps the code's fingerprint, not the code. A **Forget this device** link at the bottom of each page clears it, for example on a shared computer.

This is a light gate, not real security. GitHub Pages serves the page files and the survey files publicly, so anyone who finds a survey file can read its questions and scoring. The code only stops someone who stumbles on the link from taking the survey. Keep student names and personal details out of this repo and the survey files.

## Turning on GitHub Pages

1. On GitHub Free, Pages only works for a **public** repo. On GitHub Pro (or a paid organization plan) it also works for a private one. To make it public: **Settings > General > Danger Zone > Change repository visibility > Public**.
2. Go to **Settings > Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, **Branch** to `main` and the folder to `/docs`. Click **Save**.
4. After a minute or two, the page shows the site's address, usually `https://<your-username>.github.io/college-peak/`.
5. Add `?s=biotech-masters` to that address, enter the code, and take the survey once to check it.

The page tells search engines not to index it, but anyone with the link can open it.

## Trying it on your own computer

```
npm run serve
```

Then open http://localhost:8080/?s=example. The page has to be served, not opened as a file, because it loads the survey file.

## Adding automatic email later

Right now the student sends the results from their own email app. To email results automatically, the site needs a small server step, because a static page can't send email or keep an email service's key secret. One way:

1. Host on Netlify (or Vercel) instead of GitHub Pages, from this same repo.
2. Add a function such as `netlify/functions/submit.mjs` that imports `docs/scoring.js` and the survey file, scores the answers, and sends two emails through an email service like Resend, with the service's key in a hosting environment variable, never in the code.
3. Change the results screen in `docs/app.js` to post the answers and email to that function.
4. Move the access code check into the function too, against an environment variable, so the code's fingerprint is no longer in the public files.

## Files

- `docs/index.html`, `docs/app.js`, `docs/styles.css`: the page.
- `docs/scoring.js`: scoring, the results summary and the access code check.
- `docs/surveys/*.json`: one file per survey.
- `scripts/check.mjs`, `scripts/set-code.mjs`: helpers for `npm run check` and `npm run set-code`.
- `scripts/winners/`: the every-combination check behind `npm run winners`.
- `test/scoring.test.mjs`: tests for the scoring (`npm test`).
