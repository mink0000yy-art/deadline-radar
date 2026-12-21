(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DeadlineLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parseDate(str) {
    if (typeof str !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!match) return null;

    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const date = new Date(Date.UTC(y, m - 1, d));

    if (
      date.getUTCFullYear() !== y ||
      date.getUTCMonth() !== m - 1 ||
      date.getUTCDate() !== d
    ) {
      return null;
    }
    return { y, m, d };
  }

  function daysUntil(expiryStr, todayStr) {
    const expiry = parseDate(expiryStr);
    const today = parseDate(todayStr);
    if (!expiry || !today) return null;

    const expiryDay = Date.UTC(expiry.y, expiry.m - 1, expiry.d) / 86400000;
    const todayDay = Date.UTC(today.y, today.m - 1, today.d) / 86400000;
    return expiryDay - todayDay;
  }

  function urgencyBand(days) {
    if (days < 0) return "expired";
    if (days <= 3) return "critical";
    if (days <= 7) return "soon";
    if (days <= 30) return "watch";
    return "safe";
  }

  function sortEntries(entries, todayStr) {
    return entries.slice().sort(function (a, b) {
      const daysA = daysUntil(a && a.expiry, todayStr);
      const daysB = daysUntil(b && b.expiry, todayStr);
      if (daysA === null && daysB !== null) return 1;
      if (daysB === null && daysA !== null) return -1;
      if (daysA !== null && daysB !== null && daysA !== daysB) return daysA - daysB;

      const amountA = Number(a && a.amount);
      const amountB = Number(b && b.amount);
      const finiteA = Number.isFinite(amountA) ? amountA : -Infinity;
      const finiteB = Number.isFinite(amountB) ? amountB : -Infinity;
      return finiteB - finiteA;
    });
  }

  function valueAtRisk(entries, todayStr, windowDays) {
    const window = windowDays === undefined ? 30 : windowDays;
    return entries.reduce(function (sum, entry) {
      const days = daysUntil(entry && entry.expiry, todayStr);
      const amount = Number(entry && entry.amount);
      if (days !== null && days >= 0 && days <= window && Number.isFinite(amount)) {
        return sum + amount;
      }
      return sum;
    }, 0);
  }

  function validateEntry(raw) {
    const errors = [];
    const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const name = typeof source.name === "string" ? source.name.trim() : "";
    const amount = typeof source.amount === "number" || typeof source.amount === "string"
      ? Number(source.amount)
      : NaN;
    const expiry = source.expiry;
    const provider = typeof source.provider === "string" ? source.provider.trim() : "";
    const note = typeof source.note === "string" ? source.note.trim() : "";

    if (!name) errors.push("name is required");
    if (!Number.isFinite(amount) || amount < 0) errors.push("amount must be a finite number greater than or equal to 0");
    if (!parseDate(expiry)) errors.push("expiry must be a valid YYYY-MM-DD date");

    const id = typeof source.id === "string" && source.id.trim()
      ? source.id
      : (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : "entry-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));

    return {
      ok: errors.length === 0,
      errors,
      entry: { id, name, provider, amount, expiry, note }
    };
  }

  function parseImport(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (_error) {
      return { ok: false, entries: [], errors: ["invalid JSON"] };
    }

    const items = Array.isArray(data)
      ? data
      : data && typeof data === "object" && Array.isArray(data.entries)
        ? data.entries
        : null;

    if (!items) return { ok: false, entries: [], errors: ["expected an array or an object with an entries array"] };

    const entries = [];
    const errors = [];
    items.forEach(function (item, index) {
      const result = validateEntry(item);
      if (result.ok) entries.push(result.entry);
      else errors.push("entry " + (index + 1) + ": " + result.errors.join(", "));
    });

    return { ok: true, entries, errors };
  }

  function escapeHtml(str) {
    if (typeof str !== "string") return "";
    return str.replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function addMonthsClamped(dateStr, months) {
    const date = parseDate(dateStr);
    if (!date || !Number.isInteger(months)) return null;
    const index = date.y * 12 + date.m - 1 + months;
    const year = Math.floor(index / 12);
    const monthIndex = ((index % 12) + 12) % 12;
    if (year < 0 || year > 9999) return null;
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    return String(year).padStart(4, "0") + "-" +
      String(monthIndex + 1).padStart(2, "0") + "-" +
      String(Math.min(date.d, lastDay)).padStart(2, "0");
  }

  function parseLooseText(text) {
    const entries = [];
    const errors = [];
    if (typeof text !== "string") return { ok: false, entries, errors: ["input must be text"] };

    text.split(/\r?\n/).forEach(function (line, index) {
      if (!line.trim()) return;
      let name;
      let provider = "";
      let amount;
      let expiry;
      let note = "";
      const fields = line.split(",").map(function (field) {
        return field.trim().replace(/^"(.*)"$/, "$1");
      });
      const csvDateIndex = fields.findIndex(function (field) {
        return /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(field) && parseDate(field.replace(/\//g, "-"));
      });
      if (fields.length >= 4 && csvDateIndex === 3) {
        name = fields[0];
        provider = fields[1];
        amount = fields[2].replace(/[$€£¥₹,]/g, "");
        expiry = fields[3].replace(/\//g, "-");
        note = fields.slice(4).join(",");
      } else {
        const dateMatch = /\b\d{4}[-/]\d{2}[-/]\d{2}\b/.exec(line);
        const amountMatch = /[$€£¥₹]?\d[\d,]*(?:\.\d+)?/.exec(line);
        expiry = dateMatch && dateMatch[0].replace(/\//g, "-");
        amount = amountMatch && amountMatch[0].replace(/[$€£¥₹,]/g, "");
        name = line
          .replace(dateMatch ? dateMatch[0] : "", "")
          .replace(amountMatch ? amountMatch[0] : "", "")
          .replace(/^[\s,;:|–—-]+|[\s,;:|–—-]+$/g, "")
          .replace(/\s+/g, " ")
          .trim();
      }
      const result = validateEntry({ name, provider, amount, expiry, note });
      if (result.ok) entries.push(result.entry);
      else errors.push("line " + (index + 1) + ": " + result.errors.join(", "));
    });
    return { ok: errors.length === 0, entries, errors };
  }

  function escapeICSText(value) {
    return String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function toICS(entries, dtstamp) {
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Deadline Radar//EN"];
    entries.forEach(function (entry) {
      if (!entry || !parseDate(entry.expiry) ||
          !validateEntry(entry).ok) return;
      lines.push(
        "BEGIN:VEVENT",
        "UID:" + escapeICSText(entry.id) + "@deadline-radar",
        "DTSTAMP:" + String(dtstamp),
        "DTSTART;VALUE=DATE:" + entry.expiry.replace(/-/g, ""),
        "SUMMARY:" + escapeICSText("Expiry: " + entry.name),
        "DESCRIPTION:" + escapeICSText(
          "Provider: " + entry.provider + "\nAmount: " + entry.amount + "\nNote: " + entry.note
        ),
        "BEGIN:VALARM",
        "TRIGGER:-P7D",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + escapeICSText("Expiry: " + entry.name),
        "END:VALARM",
        "BEGIN:VALARM",
        "TRIGGER:-P1D",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + escapeICSText("Expiry: " + entry.name),
        "END:VALARM",
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  function toCSV(entries) {
    function field(value) {
      let text = value == null ? "" : String(value);
      if (/^[=+\-@\t]/.test(text)) text = "'" + text;
      if (/[,"\r\n]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
      return text;
    }
    return ["name,provider,amount,expiry,note"].concat(entries.map(function (entry) {
      return [entry.name, entry.provider, entry.amount, entry.expiry, entry.note].map(field).join(",");
    })).join("\r\n");
  }

  function riskReport(entries, todayStr) {
    const valid = entries.filter(function (entry) {
      return entry && validateEntry(entry).ok;
    });
    const counts = { expired: 0, critical: 0, soon: 0, watch: 0, safe: 0 };
    valid.forEach(function (entry) {
      const days = daysUntil(entry.expiry, todayStr);
      if (days !== null) counts[urgencyBand(days)]++;
    });
    const rows = valid.map(function (entry) {
      return { entry, days: daysUntil(entry.expiry, todayStr) };
    }).filter(function (row) {
      return row.days !== null && row.days <= 30;
    }).sort(function (a, b) {
      return a.days - b.days;
    });
    const money = valueAtRisk(valid, todayStr, 30);
    const output = [
      "# Deadline Radar Risk Report",
      "",
      "Generated for: " + todayStr,
      "",
      "Value at risk (next 30 days): " + money,
      "",
      "Counts by urgency band:",
      "",
      "- Expired: " + counts.expired,
      "- Critical: " + counts.critical,
      "- Soon: " + counts.soon,
      "- Watch: " + counts.watch,
      "- Safe: " + counts.safe,
      "",
      "| Name | Expiry | Days | Amount | Band |",
      "| --- | --- | ---: | ---: | --- |"
    ];
    if (!valid.length) output.push("| No entries |  |  |  |  |");
    else rows.forEach(function (row) {
      output.push("| " + String(row.entry.name).replace(/[\r\n]+/g, " ").replace(/\|/g, "\\|") +
        " | " + row.entry.expiry + " | " + row.days + " | " +
        row.entry.amount + " | " + urgencyBand(row.days) + " |");
    });
    return output.join("\n");
  }

  function filterEntries(entries, options, todayStr) {
    const settings = options || {};
    const query = typeof settings.query === "string" ? settings.query.trim().toLowerCase() : "";
    const band = settings.band;
    const filterBand = band && band !== "all";

    return entries.filter(function (entry) {
      const searchable = [entry && entry.name, entry && entry.provider, entry && entry.note]
        .filter(function (value) { return typeof value === "string"; })
        .join(" ")
        .toLowerCase();
      if (query && searchable.indexOf(query) === -1) return false;
      if (filterBand) {
        const days = daysUntil(entry && entry.expiry, todayStr);
        if (days === null || urgencyBand(days) !== band) return false;
      }
      return true;
    });
  }

  function dayText(days) {
    if (days === 0) return "today";
    if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`;
    return `in ${days} day${days === 1 ? "" : "s"}`;
  }

  return {
    parseDate,
    daysUntil,
    urgencyBand,
    sortEntries,
    valueAtRisk,
    validateEntry,
    parseImport,
    filterEntries,
    escapeHtml,
    addMonthsClamped,
    parseLooseText,
    toICS,
    toCSV,
    riskReport,
    dayText
  };
});
