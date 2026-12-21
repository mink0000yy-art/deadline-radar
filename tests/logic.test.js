"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const logic = require("../logic.js");

test("parseDate accepts real calendar dates and rejects invalid formats", () => {
  assert.deepEqual(logic.parseDate("2024-02-29"), { y: 2024, m: 2, d: 29 });
  assert.equal(logic.parseDate("2023-02-29"), null);
  assert.equal(logic.parseDate("2024-2-09"), null);
  assert.equal(logic.parseDate(null), null);
});

test("daysUntil handles month boundaries", () => {
  assert.equal(logic.daysUntil("2026-03-01", "2026-02-28"), 1);
  assert.equal(logic.daysUntil("2026-02-28", "2026-03-01"), -1);
});

test("daysUntil handles year and leap-day boundaries", () => {
  assert.equal(logic.daysUntil("2025-01-01", "2024-12-31"), 1);
  assert.equal(logic.daysUntil("2024-03-01", "2024-02-28"), 2);
  assert.equal(logic.daysUntil("2024-03-01", "2024-02-29"), 1);
});

test("daysUntil uses UTC calendar math across DST-adjacent dates", () => {
  assert.equal(logic.daysUntil("2026-03-09", "2026-03-07"), 2);
  assert.equal(logic.daysUntil("2026-11-02", "2026-10-31"), 2);
});

test("daysUntil returns null for invalid dates", () => {
  assert.equal(logic.daysUntil("2024-02-30", "2024-02-01"), null);
  assert.equal(logic.daysUntil("2024-02-01", "bad"), null);
});

test("urgencyBand covers all requested boundaries", () => {
  assert.deepEqual(
    [-1, 0, 3, 4, 7, 8, 30, 31].map(logic.urgencyBand),
    ["expired", "critical", "critical", "soon", "soon", "watch", "watch", "safe"]
  );
});

test("sortEntries orders expiry, then amount descending, without mutation", () => {
  const entries = [
    { id: "later", expiry: "2026-01-12", amount: 1 },
    { id: "low", expiry: "2026-01-10", amount: 5 },
    { id: "high", expiry: "2026-01-10", amount: 20 },
    { id: "invalid", expiry: "2026-02-30", amount: 100 }
  ];
  const original = entries.slice();
  const sorted = logic.sortEntries(entries, "2026-01-10");

  assert.deepEqual(sorted.map((entry) => entry.id), ["high", "low", "later", "invalid"]);
  assert.deepEqual(entries, original);
  assert.notEqual(sorted, entries);
});

test("sortEntries puts invalid dates last", () => {
  const sorted = logic.sortEntries([
    { id: "bad", expiry: "no-date", amount: 100 },
    { id: "valid", expiry: "2026-01-10", amount: 0 }
  ], "2026-01-10");
  assert.deepEqual(sorted.map((entry) => entry.id), ["valid", "bad"]);
});

test("valueAtRisk includes today and the window end, excludes expired and invalid", () => {
  const entries = [
    { expiry: "2026-01-10", amount: 10 },
    { expiry: "2026-02-09", amount: 20 },
    { expiry: "2026-02-10", amount: 30 },
    { expiry: "2026-01-09", amount: 40 },
    { expiry: "invalid", amount: 50 },
    { expiry: "2026-01-11", amount: Infinity }
  ];
  assert.equal(logic.valueAtRisk(entries, "2026-01-10"), 30);
});

test("valueAtRisk accepts a custom window", () => {
  assert.equal(logic.valueAtRisk([
    { expiry: "2026-01-11", amount: 7 },
    { expiry: "2026-01-12", amount: 9 }
  ], "2026-01-10", 1), 7);
});

test("validateEntry normalizes fields and accepts numeric strings", () => {
  const result = logic.validateEntry({
    id: "sample-1",
    name: "  Fictional Workspace  ",
    provider: "  Example Co ",
    amount: "12.50",
    expiry: "2026-06-01",
    note: "  Sample note "
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.entry, {
    id: "sample-1",
    name: "Fictional Workspace",
    provider: "Example Co",
    amount: 12.5,
    expiry: "2026-06-01",
    note: "Sample note"
  });
});

test("validateEntry rejects missing name, invalid amount, and invalid expiry", () => {
  const result = logic.validateEntry({ name: " ", amount: "-1", expiry: "2026-02-30" });
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 3);
});

test("validateEntry generates an id when no non-empty string id is supplied", () => {
  const result = logic.validateEntry({ name: "Sample plan", amount: 0, expiry: "2026-06-01", id: " " });
  assert.equal(result.ok, true);
  assert.equal(typeof result.entry.id, "string");
  assert.ok(result.entry.id.length > 0);
});

test("parseImport accepts an array and an entries object", () => {
  const item = { name: "Sample trial", amount: 5, expiry: "2026-06-01" };
  assert.equal(logic.parseImport(JSON.stringify([item])).ok, true);
  assert.equal(logic.parseImport(JSON.stringify({ entries: [item] })).entries.length, 1);
});

test("parseImport rejects invalid JSON and unusable shapes without throwing", () => {
  assert.deepEqual(logic.parseImport("{"), { ok: false, entries: [], errors: ["invalid JSON"] });
  assert.equal(logic.parseImport(JSON.stringify({ entries: "nope" })).ok, false);
});

test("parseImport reports invalid rows and keeps valid rows", () => {
  const result = logic.parseImport(JSON.stringify([
    { name: "Valid sample", amount: 8, expiry: "2026-06-01" },
    { name: "", amount: 8, expiry: "2026-06-01" }
  ]));
  assert.equal(result.ok, true);
  assert.equal(result.entries.length, 1);
  assert.match(result.errors[0], /entry 2/);
});

test("escapeHtml escapes markup characters and ignores non-strings", () => {
  assert.equal(logic.escapeHtml(`<script>"&'</script>`), "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;");
  assert.equal(logic.escapeHtml(12), "");
});

test("addMonthsClamped handles month ends, leap years, and negative shifts", () => {
  assert.equal(logic.addMonthsClamped("2026-01-31", 1), "2026-02-28");
  assert.equal(logic.addMonthsClamped("2028-01-31", 1), "2028-02-29");
  assert.equal(logic.addMonthsClamped("2026-03-31", -1), "2026-02-28");
  assert.equal(logic.addMonthsClamped("invalid", 1), null);
});

test("parseLooseText accepts structured CSV, loose text, and reports garbage lines", () => {
  const result = logic.parseLooseText(
    "Example Plan expires $12.50 on 2026-06-01\nSample,Provider,20,2026-06-02,note\njust garbage"
  );
  assert.equal(result.entries.length, 2);
  assert.equal(result.entries[0].name, "Example Plan expires on");
  assert.equal(result.entries[0].amount, 12.5);
  assert.equal(result.entries[1].provider, "Provider");
  assert.match(result.errors[0], /line 3/);
});

test("toICS includes both alarms and escapes commas", () => {
  const ics = logic.toICS([{
    id: "sample",
    name: "Plan, Sample",
    provider: "Example, Co",
    amount: 10,
    expiry: "2026-06-01",
    note: "trial"
  }], "20260101T000000Z");
  assert.match(ics, /TRIGGER:-P7D/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /SUMMARY:Expiry: Plan\\, Sample/);
  assert.ok(ics.includes("\r\n"));
});

test("toCSV prefixes formula injection fields", () => {
  const csv = logic.toCSV([{
    name: "=2+2",
    provider: "Example",
    amount: 10,
    expiry: "2026-06-01",
    note: "safe"
  }]);
  assert.match(csv, /'=2\+2/);
});

test("riskReport works for empty and populated entries", () => {
  assert.match(logic.riskReport([], "2026-01-10"), /No entries/);
  const report = logic.riskReport([{
    id: "sample",
    name: "Plan | Sample",
    provider: "Example",
    amount: 12,
    expiry: "2026-01-12",
    note: ""
  }], "2026-01-10");
  assert.match(report, /Plan \\| Sample/);
  assert.match(report, /Value at risk \(next 30 days\): 12/);
});

test("filterEntries searches name, provider, and note and applies urgency band", () => {
  const entries = [
    { name: "Fictional Workspace", provider: "Northwind", note: "Team tools", expiry: "2026-01-12" },
    { name: "Sample Storage", provider: "Contoso", note: "Backup", expiry: "2026-01-30" },
    { name: "Other Trial", provider: "Example Co", note: "Northwind migration", expiry: "2026-01-10" }
  ];

  assert.equal(logic.filterEntries(entries, { query: "NORTHWIND" }, "2026-01-10").length, 2);
  assert.equal(logic.filterEntries(entries, { query: "contoso" }, "2026-01-10")[0].name, "Sample Storage");
  assert.equal(logic.filterEntries(entries, { query: "backup" }, "2026-01-10").length, 1);
  assert.deepEqual(
    logic.filterEntries(entries, { band: "critical" }, "2026-01-10").map((entry) => entry.name),
    ["Fictional Workspace", "Other Trial"]
  );
});

test("dayText formats relative days", () => {
  assert.equal(logic.dayText(-2), "2 days ago");
  assert.equal(logic.dayText(-1), "1 day ago");
  assert.equal(logic.dayText(0), "today");
  assert.equal(logic.dayText(1), "in 1 day");
  assert.equal(logic.dayText(5), "in 5 days");
});
