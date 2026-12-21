'use strict';

const fs = require('node:fs');
const path = require('node:path');
const logic = require('../logic.js');

const deadlinesPath = path.join(__dirname, '..', 'deadlines.json');
const reportPath = path.join(__dirname, '..', 'risk-report.md');

function utcToday() {
  return new Date().toISOString().slice(0, 10);
}

function main() {
  let raw;
  try {
    raw = fs.readFileSync(deadlinesPath, 'utf8');
  } catch (error) {
    console.error(`Unable to read deadlines.json: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.error(`Unable to parse deadlines.json: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  let result;
  try {
    result = logic.parseImport(raw);
  } catch (error) {
    console.error(`Unable to validate deadlines.json: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  const entries = Array.isArray(result) ? result : result?.entries;
  if (!Array.isArray(entries)) {
    console.error('Unable to validate deadlines.json: parseImport returned no entries.');
    process.exitCode = 2;
    return;
  }

  const today = process.env.DEADLINE_TODAY || utcToday();
  let report;
  try {
    report = logic.riskReport(entries, today);
  } catch (error) {
    console.error(`Unable to generate risk report: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  try {
    fs.writeFileSync(reportPath, report, 'utf8');
  } catch (error) {
    console.error(`Unable to write risk-report.md: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  const withinSevenDays = entries.filter((entry) => {
    const days = logic.daysUntil(entry.expiry, today);
    return days <= 7;
  }).length;

  console.log(`Checked ${entries.length} deadlines; ${withinSevenDays} expired or expiring within 7 days.`);
  process.exitCode = withinSevenDays > 0 ? 1 : 0;
}

main();
