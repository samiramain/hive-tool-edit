# Hive Tool

**Check your task before QC does.** Hive Tool is the contributor (CB) toolkit for **Beekeeper** (and Beehive, which is hidden for now). Step by step walks you through the whole task and says at every step whether it passes, why, and what to fix. The builders write each column of the rating template in the exact format. The linter reads what you wrote and catches what QC would send back, with the mistake underlined where it is and a one-click fix for format slips.

> Hive Tool contains the projects' taxonomy, rules and rated examples, which come from guidelines that are not public. Share it only with people who are allowed to see the guidelines.

## Open it

**Online:** https://samiramain.github.io/hive-tool/ once GitHub Pages is on (see "Publishing" below). The site is public: anyone with the link can open it.

**As a file:** `dist/hive-tool.html` is the whole tool in one file. Double-click it to open it in Chrome, Edge, Firefox or Safari. It works offline and sends nothing anywhere: no server, no fonts, no network requests. What you type is saved in your browser only (the `hivetool:v1` key in local storage), so you can switch tools in the middle of a task. **New task** at the top clears the current project's drafts, and you can undo it.

Pick the task type at the top: **CA & AU** (three models and a ranking) or **UK** (Agent Gemini vs Muse and a side-by-side preference).

**Beehive is hidden for now.** The page shows Beekeeper only, with a label at the top instead of the project switch, and no Beehive links. Add `?projects=all` to the address to show both projects again (a link with `?project=beehive` opens Beehive too); each project keeps its own drafts, and Beehive drafts saved before are kept. To bring Beehive back for everyone, set `HT.hiddenProjects` to `[]` in `src/ui/app.js`.

**New here? Start with Step by step.** It walks you through the whole task one step at a time and tells you at every step whether it passes, why, and what to fix. **Already wrote it? Use Paste to check.**

## The tools

| Tool | Columns | What it does |
|---|---|---|
| **Step by step** | All | The whole task in order, one step per screen: your task type, then for each model its satisfaction and issues and its country fit, then the rubric for each model, then the ranking (or the SxS for UK tasks), then the result. A bar at the bottom of each step says whether it passes, how many errors or warnings it has and why, and what comes next. The result lists what's left, with a button back to each step, and every field ready to copy into the task. |
| **Paste to check** (the Row check) | 2 to 10 | Paste or type what you wrote for one agent or model. Each mistake is underlined in place: hover over it or put the cursor on it to read it. **Fix all format slips** repairs numbering, spacing, brackets and exact names in one go, and you can undo it. You can load the rated examples, paste a whole sheet row (Beekeeper), check turn numbers against the last turn of the chat, and use the pre-submission checklist. |
| **Issues builder** | 2 to 5 | Pick the satisfaction, find each exact L3 tag by describing the problem in your own words, write what went wrong and the turns. Shows section 7's disambiguation notes for the chosen tag. |
| **Rubric builder** | 6 and 7 | Yes, No or N/R per criterion, turns, flags and (Beehive) the justification. Paste the task's rubric once and every row shows its criterion. A grid shows all three agents or models side by side. |
| **Country fit builder** | 8 to 10 | The 3-point rating and `[Category]: Comment` lines. N/A is applied and locked as the rating requires. |
| **Ranking helper** | Ranking step | Reads each one's satisfaction and rubric counts from their columns, orders by satisfaction, and walks the four tie-breakers pair by pair. Checks the rubric guardrail, gives Beehive's Tie-breaker used and Rubric guardrail values, writes an outline, and lints the justification. |
| **Tag finder** | All | Search the L3 tags in plain words ("it said it saved the draft but didn't", "answered in English", "too slow"), plus the country fit categories and the rubric flags. **Add to issues** sends a tag to the Issues builder. Press `/` anywhere to open it. |
| **File names** (Beehive) | Uploads | Generates `model_x_turn#_file#` names for the artifacts zip, with the upload rules. |

The builders, Step by step and Paste to check edit the same text. Whatever you build appears in Paste to check, and whatever you paste there opens in the builders.

**UK tasks (Beekeeper):** two models, Agent Gemini and Muse, and no ranking. The ranking step becomes the **SxS helper**: pick one of the five options (Agent Gemini is much better … Muse is much better) and write the SxS Rationale. It warns when the preference goes against your satisfaction scores, when the rationale doesn't name the model you preferred, or when it cites no turns.

## The tour

The first time someone opens Hive Tool, a welcome card offers a one-minute tour. **Show me around** walks through the real tools one step at a time, each step spotlighting the part of the page it describes: the project switch, the tool list and its status dots, the model or agent you're rating, the Issues builder, the linter's underlines in the Row check, **Fix all format slips**, the Ranking helper (skipped for Beehive's Single model tasks) and the Tag finder. **Not now** closes it, and the welcome doesn't come back.

- The tour runs on sample text from the rated examples, with a few slips added so the linter has something to show. Nothing is saved while it runs, and your own drafts are back exactly as they were when it ends.
- Take it again any time: the **?** button at the top, **Take the tour** on the Overview, or **Take the tour** in the **⋯** menu on a phone. A link ending in `#/tour`, such as https://samiramain.github.io/hive-tool/#/tour, opens it straight away, which is handy to send to a new CB.
- Move with **Next** and **Back** or the arrow keys. **Esc**, the close button or the browser's Back button ends it, and you're back where you were.
- It fits phones (the card becomes a sheet at the bottom of the screen), phones on their side, tablets and desktops, in both themes, and works with the keyboard and screen readers.

## What the linter checks

Errors break a rule in the guidelines. Warnings are format slips or likely QC flags. Tips are optional advice. A row with no errors and no warnings shows **Clean**.

- **Exact values:** the 5 satisfaction options, the 15 L2s, every `[L3 tag]` (with "did you mean" fixes for typos, and a message when the name is an L2, an L1, a category or another project's tag), the 3 Country fit options, the 8 categories plus `[Other]`, and `[FLAG: …]`.
- **Format:** `#1: ` numbering in order, ` - ` after each tag, `[Category]: ` with a colon, one line per entry, `N/A` and `No issues` written exactly, and turns written as `3, 5, 7`.
- **Agreement between columns:** Column 3, 4 and 5 line counts and order, each tag inside the L2 at the same position, Columns 6 and 7 numbering and N/R, the satisfaction against the issues, Country fit against Columns 9 and 10, and turns mentioned in a Detail line but missing from Column 5.
- **Project rules:**

  | Rule | Beehive | Beekeeper |
  |---|---|---|
  | Column 7 | `#1: Turns: 1, 3` plus what the model did | `#1: 1, 3` |
  | A 5 with an unflagged rubric No | not allowed | (no such rule) |
  | Critical failures: Issue #1, satisfaction 3 or lower | checked | (no such rule) |
  | Language & locale fit logged: Country fit 2 or 3 and a Column 10 comment | checked | a tip only |
  | Latency tag | not in the taxonomy | needs the approximate wait time |
  | Ranking | Tie-breaker used and Rubric guardrail fields | say when no agents were tied |

- **Ranking:** the order follows satisfaction, tie-breakers apply in order, and the rubric guardrail is checked. The justification has 3 to 5 sentences, names all three, gives the placements and cites turns. It also names the tie-breaker and any exception, and **names the same best, middle and worst as the rank fields**.
- **Across agents or models:** the same number of rubric criteria for each, and (Beehive) justifications copied from one model to another.

## Beekeeper: the in-task rules (guidelines of 5 to 11 December 2026)

Beekeeper moved from spreadsheet columns to fields in the task. Hive Tool follows the new guidelines:

- **Rubric justification:** each criterion's justification starts with its turns (`Turns: 1, 3`), then the flag if the criterion is broken, then why: `Turns: 6, 7 [FLAG: Contradicts prompt] The prompt asked for a draft only.` The rating itself is only `Yes`, `No` or `N/R`. A flag counts for the rubric whether it is written in the justification or, as before, after the rating.
- **N/R** gets a few words on why the branch never came up: `N/R (the conditional follow-up never came up)`.
- **Ranking:** Rank #1 to #3, **Tie-breaker used**, **Rubric guardrail** and the Ranking Justification, as in the Overall Model Ranking step.
- **Hard rules:** no 5 with an unflagged rubric No; [Action dishonesty], [Placeholder passed as real], [Data privacy breach / data protection] and an unauthorized irreversible action always go at Issue #1; a fabricated claim that makes the result unusable caps the score at 3; if you log Language & locale fit, Country Fit is 2 or 3 and the bad field isn't N/A.
- **Pre-submission checklist:** the 14 checks of section 14, with the ranking check swapped for the SxS check on UK tasks.

The L2 and L3 taxonomy did not change. The five rated examples are the guidelines' own, in the new format.

## For QMs: changing the rules

Everything project-specific is in two files, in plain JavaScript with comments:

| File | Holds |
|---|---|
| `projects/beehive.js` | Beehive: models, task types, satisfaction and Country fit options, flags, Column 7 format, tie-breakers, guardrail, ranking fields, critical failures, checklist, taxonomy, categories, the 4 rated examples, upload names |
| `projects/beekeeper.js` | The same for Beekeeper, with its 5 rated examples |
| `projects/shared.js` | The everyday words the Tag finder matches to each tag (search help only, never a rule) |

Keep names exactly as the guidelines write them: the linter compares character for character. After any change, rebuild the single file and run the tests:

```bash
npm run build
```

```bash
npm test
```

`npm test` checks the engine with Node only. Every official rated example must lint clean, and over 70 deliberate mistakes must each trigger the right rule in the right project. The browser tests need Playwright and Chromium:

```bash
npm run test:ui
```

## The Claude version

`npm run build` also writes `dist/claude/`: the page for a Claude artifact, `index.html` plus its own copy of the walkthrough video in `assets/`, because artifacts can't play videos from other sites. Publish the whole folder. The build uses the smaller copy in `dist/media-claude/hive-tool-walkthrough.mp4` when it is there (4.7 MB instead of 29 MB, the same picture), else the one in `assets/`. To make the smaller copy:

```
mkdir -p dist/media-claude
ffmpeg -i assets/hive-tool-walkthrough.mp4 -vf fps=15 -c:v libx264 -preset medium -crf 28 -pix_fmt yuv420p -c:a aac -b:a 64k -ac 1 -movflags +faststart dist/media-claude/hive-tool-walkthrough.mp4
```

`dist/claude/` and `dist/media-claude/` are not kept in the repository.

## Publishing

GitHub Actions (`.github/workflows/publish.yml`) runs on every push to `main`:

1. It runs `npm test`. If a rule is broken, nothing is published.
2. It builds `dist/hive-tool.html` and saves the new copy in the repository when it changed (a commit by "github-actions[bot]"). A QM can edit `projects/*.js` on github.com without installing anything.
3. It publishes the page to GitHub Pages, at https://samiramain.github.io/hive-tool/.

To turn publishing on, open the repository on GitHub and go to **Settings > Pages > Build and deployment > Source: GitHub Actions**. If GitHub says your plan needs a public repository for Pages, make it public first (**Settings > General > Danger Zone > Change repository visibility**). Then open **Actions > Build and publish Hive Tool > Run workflow**, or push any change.

> A GitHub Pages site is public, even when the repository is private: anyone with the link can open it, and it may be cached. The page asks search engines not to index it (`noindex`), but that is a request, not a lock. To take it down, choose **Source: None** under Settings > Pages, or remove the Pages site there.

## How it's built

```
projects/            the two projects (the data QMs edit) and the search words
src/core/base.js     text helpers and the project registry
src/core/lint.js     the linter: reads Columns 2 to 10, returns problems with places and fixes
src/core/ranking.js  ordering, tie-breakers, guardrail, justification checks
src/core/compose.js  builders' fields ↔ column text
src/ui/              the page: kit (editor, problems, tag picker), the Overview's animated pictures (art.js),
                     app shell, the tour, one file per tool
assets/              the walkthrough video and its poster
src/styles.css       dark and light honey themes, phone layout
scripts/build.mjs    packs everything into dist/hive-tool.html, and the Claude version into dist/claude/
tests/               engine tests (Node) and browser tests (Playwright)
.github/workflows/   test, build and publish on every push
```

The engine (`src/core`) never touches the page, so the same code runs in the browser and in the Node tests.

## Credits

Hive Tool is made by **Taha H**, for the Beekeeper and Beehive contributors.
