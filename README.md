# Deadline Radar

**Never let credits expire.** A zero-dependency static web app that tracks
free-credit, trial, voucher, and subscription expiry deadlines — with a real
alert loop and no backend, no account, and no cost.

Built solo with Codex for GeeksforGeeks × OpenAI **Build with Codex**.
Design scheme externally reviewed before implementation (Gemini Helium);
evidence in [`EVIDENCE.md`](EVIDENCE.md),
spec in [`docs/spec.md`](docs/spec.md).

| Live app | CI | Alert Issue |
|---|---|---|
| [mink0000yy-art.github.io/deadline-radar](https://mink0000yy-art.github.io/deadline-radar/) | [CI workflow](https://github.com/mink0000yy-art/deadline-radar/actions/workflows/ci.yml) | [Risk tracking Issue #1](https://github.com/mink0000yy-art/deadline-radar/issues/1) |

![Deadline Radar screenshot](docs/screenshot.png)

<img src="docs/screenshot-mobile.png" alt="Deadline Radar at 390px phone width" width="260">

## The problem
Free credits and trials are money already in your pocket — until the expiry
date passes quietly. Spreadsheets don't send reminders, and a SaaS subscription
to watch your other subscriptions is absurd. Deadline Radar is one HTML file's
worth of machinery that closes the loop.

## Features
- **Urgency bands** — expired / critical ≤3d / soon ≤7d / watch ≤30d / safe,
  color + text label, sorted by expiry with expired first.
- **Value at risk** — headline total expiring in the next 30 days.
- **CRUD + search + band filter**, persisted in `localStorage`.
- **Calendar alerts** — export `.ics` with 7-day and 1-day reminders; your
  own calendar becomes the notification system.
- **Paste import** — drop unstructured text or CSV lines; deterministic regex
  parsing extracts dates and amounts. No LLM, no network.
- **Import/export** — JSON backup, CSV export with formula-injection guard.
- **Automate** — a GitHub Actions cron scans `deadlines.json`, writes a
  markdown risk report, and maintains a single tracking Issue. Your entries
  stay in your browser (no backend, by design); the bridge is explicit:
  Export JSON in the app → commit it as `deadlines.json` → the cron watches
  that copy. Tested end-to-end in
  [`EVIDENCE.md`](EVIDENCE.md#alert-loop-bridge-walkthrough-tested-locally-2026-12-21).
- **Safe by construction** — user data rendered via `textContent`, strict
  import validation, fictional sample data, zero tracking.

## Run it
```bash
# Option A: just open index.html in a browser (file:// works)
# Option B: serve it
python3 -m http.server 8000   # then http://localhost:8000
# Tests
node --test
node --test --experimental-test-coverage
# Headless smoke test (CI runs this; needs puppeteer-core + Chrome)
CHROME_PATH=/usr/bin/google-chrome node tests/smoke.mjs
# Risk report (same script Actions runs)
node scripts/check-deadlines.js
```
No build step, no dependencies, relative paths only — GitHub Pages ready.


## Lifecycle
Understand → Plan → Design → Build → Test → Review → Ship → Automate.
Each stage, the Codex runs behind it, model/reasoning choices, commits, and
verification results are recorded in [`EVIDENCE.md`](EVIDENCE.md).

## Judging map
| Criterion | Weight | Where it lives |
|---|---|---|
| Lifecycle coverage & depth | 30 | [Eight stages](EVIDENCE.md#eight-lifecycle-stages), [`docs/spec.md`](docs/spec.md) |
| Codex capability use & fit | 25 | [Task ledger](EVIDENCE.md#task-ledger) + [review findings → fix commits](EVIDENCE.md#review-findings--fix-commits) |
| Model & reasoning discipline | 20 | [Routing policy](EVIDENCE.md#model-routing-policy) + [call-result table](EVIDENCE.md#call-result-table-every-codex-invocation) |
| Working result & craft | 15 | Tests + coverage, CI, [boundary matrix](docs/spec.md#boundary-case-matrix) |
| Problem & originality | 10 | Alert loop (.ics + paste parse + Actions Issue), [bridge walkthrough](EVIDENCE.md#alert-loop-bridge-walkthrough-tested-locally-2026-12-21) |

## License
MIT — see [`LICENSE`](LICENSE).
