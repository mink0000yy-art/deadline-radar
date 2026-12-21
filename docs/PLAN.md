# Plan

## Problem
Free credits, trials, vouchers, and subscriptions expire quietly. The money is
already "yours", but if nobody watches the date, it evaporates. A spreadsheet
works until it doesn't get opened; a heavy SaaS is overkill for a list of dates.

## Scope (v1)
- Entries: name, provider, amount, expiry date, note.
- Urgency bands: expired / ≤3 days / ≤7 days / ≤30 days / safe, sorted by
  expiry with expired first.
- Headline metric: total value expiring in the next 30 days ("at risk").
- Search + band filter.
- Import/export JSON (portable backup, no account needed).
- localStorage persistence; fictional sample data on first run.

## Non-goals
Accounts, sync, notifications, currency conversion, multi-user. Zero cost and
zero maintenance beat features here.

## Lifecycle map
Understand → Plan → Design → Build → Test → Review → Ship → Automate.
Evidence for each stage is recorded in `EVIDENCE.md`.

## Model discipline
Default model for everything; low reasoning effort for boilerplate and pure
logic with tests as the safety net, medium for UI composition, high reserved
for the review pass where judgment matters most.
