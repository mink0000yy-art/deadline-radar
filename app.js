(() => {
  "use strict";

  const KEY = "deadline-radar-entries-v1";
  const logic = window.DeadlineLogic;
  const $ = (id) => document.getElementById(id);
  const els = {
    risk: $("stat-risk"),
    soon: $("stat-soon"),
    total: $("stat-total"),
    search: $("search"),
    band: $("band-filter"),
    entries: $("entries"),
    empty: $("empty"),
    form: $("entry-form"),
    name: $("f-name"),
    provider: $("f-provider"),
    amount: $("f-amount"),
    expiry: $("f-expiry"),
    note: $("f-note"),
    submit: $("submit-btn"),
    cancel: $("cancel-edit"),
    file: $("import-file"),
    paste: $("paste-import"),
    status: $("status")
  };

  let items = [];
  let editingId = null;

  const labels = {
    expired: "Expired",
    critical: "Critical",
    soon: "Soon",
    watch: "Watch",
    safe: "Safe"
  };

  function todayString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function shiftDate(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function seed() {
    return [
      { id: "sample-1", name: "Cloud storage plan", provider: "Northstar Cloud", amount: 12.99, expiry: shiftDate(-4), note: "Review archived files first." },
      { id: "sample-2", name: "Design toolkit", provider: "Paper Kite Studio", amount: 48, expiry: shiftDate(2), note: "Monthly plan; check renewal settings." },
      { id: "sample-3", name: "Bike service warranty", provider: "Copper Wheel Co.", amount: 89.5, expiry: shiftDate(6), note: "Keep the service receipt handy." },
      { id: "sample-4", name: "Language course", provider: "Bright Path Learning", amount: 120, expiry: shiftDate(21), note: "Decide whether to continue." },
      { id: "sample-5", name: "Kitchen appliance cover", provider: "Maple Shield", amount: 64.25, expiry: shiftDate(75), note: "Fictional sample reminder." }
    ];
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch (_) {
      setStatus("Could not save entries in this browser.");
    }
  }

  function setStatus(message) {
    els.status.textContent = message;
  }

  function money(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n.toLocaleString(undefined, { style: "currency", currency: "USD" }) : String(value);
  }

  function dayText(days) {
    if (days === 0) return "today";
    if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} ago`;
    return `in ${days} ${days === 1 ? "day" : "days"}`;
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function render() {
    const today = todayString();
    const filtered = logic.filterEntries(items, { query: els.search.value, band: els.band.value }, today);
    const sorted = logic.sortEntries(filtered, today);
    els.entries.replaceChildren();

    sorted.forEach((entry) => {
      const days = logic.daysUntil(entry.expiry, today);
      const band = logic.urgencyBand(days);
      const card = make("article", "entry-card");
      const header = make("div", "entry-header");
      const title = make("div", "entry-title");
      title.append(make("h3", "", entry.name));
      title.append(make("p", "entry-provider", entry.provider));
      header.append(title);
      const chip = make("span", `band-chip band-${band}`, labels[band] || band);
      header.append(chip);
      card.append(header);

      const details = make("div", "entry-details");
      details.append(make("p", "entry-amount", money(entry.amount)));
      details.append(make("p", "entry-expiry", entry.expiry));
      details.append(make("p", "entry-days", dayText(days)));
      card.append(details);

      if (entry.note) card.append(make("p", "entry-note", entry.note));

      const actions = make("div", "entry-actions");
      const edit = make("button", "button-secondary", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => beginEdit(entry));
      const remove = make("button", "button-secondary", "Delete");
      remove.type = "button";
      remove.addEventListener("click", () => {
        if (!window.confirm(`Delete "${entry.name}"?`)) return;
        items = items.filter((item) => item.id !== entry.id);
        if (editingId === entry.id) resetForm();
        save();
        render();
        setStatus("Entry deleted.");
      });
      actions.append(edit, remove);
      card.append(actions);
      els.entries.append(card);
    });

    els.empty.hidden = sorted.length !== 0;
    els.risk.textContent = money(logic.valueAtRisk(items, today, 30));
    els.soon.textContent = String(items.filter((entry) => {
      const days = logic.daysUntil(entry.expiry, today);
      return days >= 0 && days <= 7;
    }).length);
    els.total.textContent = String(items.length);
  }

  function resetForm() {
    editingId = null;
    els.form.reset();
    els.submit.textContent = "Add entry";
    els.cancel.hidden = true;
    $("form-heading").textContent = "Add an entry";
  }

  function beginEdit(entry) {
    editingId = entry.id;
    els.name.value = entry.name;
    els.provider.value = entry.provider;
    els.amount.value = entry.amount;
    els.expiry.value = entry.expiry;
    els.note.value = entry.note || "";
    els.submit.textContent = "Save changes";
    els.cancel.hidden = false;
    $("form-heading").textContent = "Edit entry";
    els.name.focus();
  }

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const candidate = {
      id: editingId || `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: els.name.value.trim(),
      provider: els.provider.value.trim(),
      amount: els.amount.value,
      expiry: els.expiry.value,
      note: els.note.value.trim()
    };
    const result = logic.validateEntry(candidate);
    if (!result || !result.ok) {
      setStatus((result && (result.error || result.message || (result.errors || []).join(" "))) || "Please check the entry fields.");
      return;
    }
    const entry = result.entry || result.value || candidate;
    if (editingId) {
      items = items.map((item) => item.id === editingId ? { ...entry, id: editingId } : item);
      setStatus("Entry updated.");
    } else {
      items.push(entry);
      setStatus("Entry added.");
    }
    save();
    resetForm();
    render();
  });

  els.cancel.addEventListener("click", resetForm);
  els.search.addEventListener("input", render);
  els.band.addEventListener("change", render);

  function download(name, type, content) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  $("export-json").addEventListener("click", () => {
    download("deadline-radar.json", "application/json", JSON.stringify({ entries: items }, null, 2));
  });
  $("export-csv").addEventListener("click", () => {
    download("deadline-radar.csv", "text/csv;charset=utf-8", logic.toCSV(items));
  });
  $("export-ics").addEventListener("click", () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    download("deadline-radar.ics", "text/calendar;charset=utf-8", logic.toICS(items, stamp));
  });

  function importText(text) {
    let result;
    try {
      result = logic.parseImport(text);
    } catch (_) {
      setStatus("Import could not be read.");
      return;
    }
    const valid = result && (result.entries || result.valid || []);
    const errors = result && (result.errors || []);
    const additions = Array.isArray(valid) ? valid : [];
    items.push(...additions);
    save();
    render();
    setStatus(`Added ${additions.length} ${additions.length === 1 ? "entry" : "entries"}.${errors.length ? ` ${errors.length} invalid row(s).` : ""}`);
  }

  els.file.addEventListener("change", async () => {
    const file = els.file.files && els.file.files[0];
    if (!file) return;
    try {
      importText(await file.text());
    } catch (_) {
      setStatus("Could not read that file.");
    }
    els.file.value = "";
  });

  $("paste-btn").addEventListener("click", () => {
    let result;
    try {
      result = logic.parseLooseText(els.paste.value);
    } catch (_) {
      setStatus("Pasted text could not be read.");
      return;
    }
    const valid = result && (result.entries || result.valid || []);
    const errors = result && (result.errors || []);
    const additions = Array.isArray(valid) ? valid : [];
    items.push(...additions);
    save();
    render();
    setStatus(`Added ${additions.length} ${additions.length === 1 ? "entry" : "entries"}.${errors.length ? ` ${errors.length} invalid row(s).` : ""}`);
  });

  try {
    const stored = localStorage.getItem(KEY);
    if (stored === null) {
      items = seed();
      save();
    } else {
      const parsed = JSON.parse(stored);
      items = Array.isArray(parsed)
        ? parsed.map((entry) => logic.validateEntry(entry)).filter((result) => result.ok).map((result) => result.entry)
        : [];
    }
  } catch (_) {
    items = [];
    setStatus("Saved entries were unreadable; showing an empty list.");
  }
  render();
})();
