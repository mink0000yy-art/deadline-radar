# Codex Evidence Pack — Deadline Radar

Workshop: GeeksforGeeks × OpenAI Build with Codex, 2026-12-20.
The design scheme was externally reviewed before implementation (Gemini
Helium, 2026-12-21: alert loop, hard charter, boundary difficulties, routing
ledger), then re-reviewed after the first build; the post-review fixes are
recorded at the end of this file. All Codex work below is real and
recorded from CLI output; nothing is reconstructed after the fact.

## Honest environment note
The local Codex CLI's tool host (`codex-code-mode-host`) is missing in this
environment, so Codex could not execute shell/file tools directly (verified
twice, including with the feature disabled). Workflow used instead: Codex
generated complete files/patches in `codex exec` (ordinary mode, Ponytail
enabled), the operator applied them verbatim, ran tests, and fed failures
back to Codex for repair. Prompts, model, reasoning effort, and token counts
below are from the actual CLI headers/footers.

## Model routing policy
| Task risk | Reasoning effort | Examples here |
|---|---|---|
| Boilerplate, markup, config, trivial repair | low | HTML/CSS, workflows, whitespace fix |
| Feature logic with tests as safety net | medium | Core-logic extension, app.js |
| Judgment: review, security, schema drift | high | Full-repo review pass |

One model throughout (`gpt-6-luna`, the CLI default); discipline is in
effort routing, not model shopping. Cheap passes are verified by tests;
the expensive pass is spent where tests cannot see (cross-file contracts).

Escalation / right-sizing triggers (applied as written, see ledger):
- **Escalate to high** when the task is judgment across files (review,
  security, schema contracts) or a cheaper pass produced a defect tests
  could not see — e.g. the automate script silently checking 0 entries
  triggered the high-effort full-repo review (run 8).
- **Stay low** when output is mechanically verifiable (markup ids checked
  against app.js, workflow YAML, whitespace) — a test or grep is the gate,
  not reasoning depth.
- **Right-size down / split** when a run times out or scope spans two
  artifacts: the medium UI run timed out at 280s with no output and was
  split into low (HTML/CSS) + medium (app.js), both of which landed.
- **Repair at low** when the failing test already localizes the defect;
  re-escalate only if the repair itself fails verification.

## Task ledger
| # | Stage | Codex run (model / effort / tokens) | Commit | Verification |
|---|---|---|---|---|
| 0 | Understand/Plan | — (externally reviewed scheme, spec, charter) | `9761a15`, `619e43c` | spec + boundary matrix written before code |
| 1 | Build (logic) | gpt-6-luna / low / 7,787 | `f13ce9e` | 1 test failed first pass (wrong test expectation, logic correct) |
| 2 | Build (alert helpers) | gpt-6-luna / medium / 13,652 | `f13ce9e` | 21/23 pass; 2 failures (double-space name, CSV test regex) |
| 3 | Test/Repair | gpt-6-luna / low / 9,544 | `f13ce9e` | patch applied; **23/23 pass**, coverage 99.69% lines / 89.63% branches |
| 4 | Design/Build (UI) | medium run timed out at 280s, no output | — | right-sized: split into two smaller runs (below) |
| 5 | Build (HTML/CSS) | gpt-6-luna / low / 7,012 | `e74a6b5` | ids cross-checked against app.js: 0 missing |
| 6 | Build (app.js) | gpt-6-luna / medium / 6,692 | `e74a6b5` | syntax ok, 0 `innerHTML`, HTTP 200 + title verified |
| 7 | Automate | gpt-6-luna / low / 5,282 | `0fccf65` | script ran but checked **0** entries → schema drift found |
| 8 | Review | gpt-6-luna / high / 14,091 | `734d1cd` | 5 findings; patch fixed filter args, `result.ok` gate, stored-data validation, markdown row injection, schema drift; script then checked 3/3, tests still 23/23 |
| 9 | Ship | — (README, evidence, changelog, license) | this commit | local only; publish + form submission pending user go-ahead |

Plus 2 tool-host probe runs (low, 5,065 + 4,407 tokens) that produced no
changes and established the environment constraint above.

## Call-result table (every Codex invocation)
| Run | Effort | Tokens | First-pass result | Failure / timeout reason |
|---|---|---:|---|---|
| probe 1 | low | 5,065 | no changes | established tool-host constraint |
| probe 2 | low | 4,407 | no changes | confirmed constraint with feature disabled |
| 1 logic | low | 7,787 | 1 test failed | wrong test expectation; logic correct |
| 2 alert helpers | medium | 13,652 | 21/23 pass | double-space name, CSV test regex |
| 3 repair | low | 9,544 | 23/23 pass | — |
| 4 UI whole | medium | — (timeout) | no output | timed out at 280s; split into runs 5+6 |
| 5 HTML/CSS | low | 7,012 | landed | ids cross-checked: 0 missing |
| 6 app.js | medium | 6,692 | landed | syntax ok, 0 `innerHTML`, HTTP 200 |
| 7 automate | low | 5,282 | ran, wrong result | checked 0 entries (schema drift) |
| 8 review | high | 14,091 | 5 findings, all fixed | see bug list below |
| 10 post-review fix | low | 3,846 | landed, tests 24/24 | first attempt hung on stdin (240s, no output); retry with stdin closed produced `dayText` + test verbatim |

## Review findings → fix commits
All five findings from the high-effort review (run 8) were fixed in a single
review-fix commit, `734d1cd` ("fix: review pass - filter args, validation
gate, schema drift"), then re-verified (tests 23/23, script 3/3):
1. `filterEntries` called with wrong argument shape in app.js → `734d1cd`.
2. Validation gate read `result.ok` inconsistently vs the logic contract → `734d1cd`.
3. Stored `localStorage` data loaded without re-validation → `734d1cd`.
4. Markdown row injection via entry names in the risk report → `734d1cd`.
5. Schema drift: automate script checked 0 of 3 entries → `734d1cd`.

## Alert-loop bridge walkthrough (tested locally, 2026-12-21)
Why two stores? Entries live in the browser (`localStorage`) by design: no
backend, no account, no network — the user's list never leaves the device.
The Actions cron cannot read a browser, so it scans a committed
`deadlines.json`. That gap is a deliberate privacy / zero-dependency
tradeoff, bridged explicitly by the app's own JSON export (same
`{entries: [...]}` shape the script validates). Walkthrough actually run:
1. Create entry through the same `validateEntry` gate the form uses:
   "Walkthrough Trial Credit", expiry 2026-12-26 → `ok: true`.
2. Export JSON in the Export-button shape → 4 entries (3 samples + 1 new).
3. Replace `deadlines.json` with the export; run
   `node scripts/check-deadlines.js` → `Checked 4 deadlines; 1 expired or
   expiring within 7 days.`, exit code 1, report shows the new entry
   (5 days, band `soon`, value at risk 25).
4. Restore sample `deadlines.json`, re-run → `Checked 3 deadlines; 0 expired
   or expiring within 7 days.`, exit 0. Working tree clean afterwards.
After publish, step 3 is what the daily cron + tracking Issue automate;
the manual export is the price of having no server, and it is documented
in the README rather than hidden.

## Eight lifecycle stages
1. **Understand** — problem + external scheme review; score gap identified
   (plain CRUD ≈ 58–68, top-3 needs 88–95), alert loop chosen as differentiator.
2. **Plan** — `docs/PLAN.md`, scope/non-goals, model routing policy.
3. **Design** — `docs/spec.md`: boundary-case matrix, light threat model,
   architecture (pure logic / thin DOM / script reuse).
4. **Build** — staged Codex generation: logic → alert helpers → UI → automate.
5. **Test** — 23 Node tests: DST weeks, leap day, cross-year, month-end
   clamping, corrupt JSON, script-payload escaping, CSV injection, empty state.
6. **Review** — high-effort pass caught 5 real bugs tests missed, incl.
   cross-file contract breaks (`filterEntries` args, `result.ok` vs `.valid`).
7. **Ship** — README, changelog, MIT license, local `v0.1.0` tag; runnable
   from `file://`, Pages-ready. Public repo + live URL pending publish step.
8. **Automate** — CI (tests + coverage on push/PR) and daily deadline-check
   cron that writes `risk-report.md` and maintains a tracking Issue.

## Non-trivial difficulties (with evidence)
- **Date/timezone boundaries:** UTC calendar-day math makes DST irrelevant;
  month-end renewal clamps (Jan 31 → Feb 28/29). Named tests cover DST
  transition weeks, leap day, and cross-year spans.
- **Import XSS / CSV injection:** user strings never reach `innerHTML`
  (grep: 0 occurrences in app.js); `escapeHtml` tested with script payload;
  CSV export quote-prefixes formula-leading cells, tested.
- **Cross-file schema drift:** automate stage silently checked 0 entries;
  caught by running the script, fixed in review, re-verified at 3/3.

## Quantified summary
- Codex runs: 9 generation/review runs + 2 probes + 1 timeout + 1 stdin
  hang (13 invocations; run 10 is the post-review fix).
- Tokens (reported): 67,906 across completed generation/review runs.
- First-pass: no stage passed untouched — 3 test failures and 5 review
  findings, all repaired and re-verified. That is the point of the ledger.
- Tests: 24 passing, 99.70% line / 90.28% branch coverage of `logic.js`
  (post-review: `dayText` moved from `app.js` into tested `logic.js`).
- Commits: 7 build stages + post-review fix commits (docs, test, evidence).

## Post-review fixes (2026-12-21, local only)
External re-review scored the first build 72/100 published, 57–60
unpublished. Applied locally: evidence chain (bug→commit list, call-result
table, tested bridge walkthrough above), professional scheme attribution,
real screenshot (`docs/screenshot.png`, headless render with sample data),
`dayText` extraction into tested logic (run 10), README publish-link slots
and judging-map anchors. Still pending the publish decision: public repo +
push, GitHub Pages live URL, first real CI/Actions runs and tracking Issue,
filling the README link slots. The placeholder git author email was later
rewritten to the author's GitHub noreply address (timestamps and messages
unchanged; evidence hashes updated to match).

## Polish pass (post re-review, 2026-12-21)
External re-review scored the first build 72/100 (published-state) and the
post-fix build 82/100, with a stop-line before publish. Applied:
- Headless-browser smoke test (`tests/smoke.mjs`, puppeteer-core installed
  `--no-save` in CI only; app stays zero-dependency): loads the page, checks
  sample entries + band legend, adds an entry through the real form, reloads
  (localStorage persistence), triggers JSON export download, asserts no
  horizontal overflow at 390px and no console errors. Local launch of Chrome
  is blocked in the build environment, so the smoke job's first real run is
  in GitHub Actions — recorded honestly rather than claimed locally.
- Urgency bands: legend with explicit thresholds (Critical ≤3d, Soon ≤7d,
  Watch ≤30d, Safe >30d), filter options carry thresholds, chips get
  `aria-label`s; band text/background contrast measured 6.69–7.95:1 (WCAG AA).
- Long titles/notes wrap (`overflow-wrap: anywhere`); 390px screenshot added
  (`docs/screenshot-mobile.png`), main screenshot refreshed after UI change.
- Real rework entries already in the ledger above: run 4 medium UI timeout →
  split low+medium; run 8 high review → 5 bugs fixed in `734d1cd`; automate
  schema drift (0 entries checked) → fixed and re-verified 3/3.

## Publish evidence (2026-12-21)
- Public repo: https://github.com/mink0000yy-art/deadline-radar
- Live app (GitHub Pages): https://mink0000yy-art.github.io/deadline-radar/
- Deadline-check workflow run (success, maintains risk Issue #1):
  https://github.com/mink0000yy-art/deadline-radar/actions/runs/50765264688
- Risk tracking Issue: https://github.com/mink0000yy-art/deadline-radar/issues/1

### Issue → Codex → PR → CI loop (real, post-publish)
First CI on main failed only the smoke job (`spawn /usr/bin/google-chrome
ENOENT`; test job green):
https://github.com/mink0000yy-art/deadline-radar/actions/runs/50764860796
Opened issue #2 "CI smoke job fails: Chrome executable not found on runner":
https://github.com/mink0000yy-art/deadline-radar/issues/2
Fix generated with local Codex (ordinary mode, `gpt-6-luna`, low reasoning;
first attempt failed because the local tool host is missing, 8,898 tokens;
retry with full context in-prompt succeeded, 15,555 tokens): robust Chrome
resolution in `tests/smoke.mjs` (CHROME_PATH if it exists, else probe common
paths + PATH, clear error otherwise) plus missing `band-chip`/`entry-header`/
`entry-details` CSS. PR #3:
https://github.com/mink0000yy-art/deadline-radar/pull/3
CI iterations on the PR, honestly: run 50766014672 still failed smoke;
diagnosis via Actions annotations (`::error::` surfacing) showed only two
failing checks — export download (Playwright `waitForEvent` API in a
puppeteer test; CDP `downloadWillBegin` also did not fire for blob downloads,
Codex low 4,031 tokens) and console errors (missing favicon 404). Final fix:
in-page blob-anchor capture (Codex low, 418 tokens as reported) + inline SVG
favicon. PR CI green (test + smoke):
https://github.com/mink0000yy-art/deadline-radar/actions/runs/50767034369
Merged to main (`874f369`); main CI green:
https://github.com/mink0000yy-art/deadline-radar/actions/runs/50767213455
