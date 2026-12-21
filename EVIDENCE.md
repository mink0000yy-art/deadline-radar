# Codex Evidence Pack — Deadline Radar

Workshop: GeeksforGeeks × OpenAI Build with Codex, 2026-12-20.
Scheme set by Gemini Helium review before building (alert loop, hard charter,
boundary difficulties, routing ledger). All Codex work below is real and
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

## Task ledger
| # | Stage | Codex run (model / effort / tokens) | Commit | Verification |
|---|---|---|---|---|
| 0 | Understand/Plan | — (Helium scheme, spec, charter) | `2ea2441`, `0562cff` | spec + boundary matrix written before code |
| 1 | Build (logic) | gpt-6-luna / low / 7,787 | `4ec3f55` | 1 test failed first pass (wrong test expectation, logic correct) |
| 2 | Build (alert helpers) | gpt-6-luna / medium / 13,652 | `4ec3f55` | 21/23 pass; 2 failures (double-space name, CSV test regex) |
| 3 | Test/Repair | gpt-6-luna / low / 9,544 | `4ec3f55` | patch applied; **23/23 pass**, coverage 99.69% lines / 89.63% branches |
| 4 | Design/Build (UI) | medium run timed out at 280s, no output | — | right-sized: split into two smaller runs (below) |
| 5 | Build (HTML/CSS) | gpt-6-luna / low / 7,012 | `da7b269` | ids cross-checked against app.js: 0 missing |
| 6 | Build (app.js) | gpt-6-luna / medium / 6,692 | `da7b269` | syntax ok, 0 `innerHTML`, HTTP 200 + title verified |
| 7 | Automate | gpt-6-luna / low / 5,282 | `617fdf1` | script ran but checked **0** entries → schema drift found |
| 8 | Review | gpt-6-luna / high / 14,091 | `f30a67b` | 5 findings; patch fixed filter args, `result.ok` gate, stored-data validation, markdown row injection, schema drift; script then checked 3/3, tests still 23/23 |
| 9 | Ship | — (README, evidence, changelog, license) | this commit | local only; publish + form submission pending user go-ahead |

Plus 2 tool-host probe runs (low, 5,065 + 4,407 tokens) that produced no
changes and established the environment constraint above.

## Eight lifecycle stages
1. **Understand** — problem + Helium scheme review; score gap identified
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
- Codex runs: 8 generation/review runs + 2 probes + 1 timeout (11 total).
- Tokens (reported): 64,060 across completed generation/review runs.
- First-pass: no stage passed untouched — 3 test failures and 5 review
  findings, all repaired and re-verified. That is the point of the ledger.
- Tests: 23 passing, 99.69% line / 89.63% branch coverage of `logic.js`.
- Commits: 7 logical stages (docs ×2, feat ×2, ci, fix, ship).
