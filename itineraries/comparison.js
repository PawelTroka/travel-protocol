(function privateComparison() {
  "use strict";

  let clearCurrent = () => {};
  function showPrivateCalculation() {
    clearCurrent();
    let settings = typeof window.takePrivateTripInput === "function" ? window.takePrivateTripInput() : null;
    if (!settings) return;

    const table = document.querySelector("#trip-comparison");
    if (!table) { settings = null; return; }
    const rows = [...table.querySelectorAll("tbody tr")];
    const reductions = new Map(rows.map(row => [row.dataset.trip, settings.lossPercent]));
    const fields = [];
    const outputs = [];
    const format = value => new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 }).format(value) + " zł";
    const number = (raw, maximum, allowZero = false) => {
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim())) return null;
      const value = Number(raw);
      return Number.isFinite(value) && (allowZero ? value >= 0 : value > 0) && value <= maximum ? value : null;
    };
    const weekdays = row => {
      const end = new Date(row.dataset.end + "T12:00:00Z");
      let count = 0;
      for (const day = new Date(row.dataset.start + "T12:00:00Z"); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
        if (day.getUTCDay() > 0 && day.getUTCDay() < 6) count++;
      }
      return count;
    };
    const refresh = () => {
      if (!settings) return;
      for (const output of outputs) {
        const reduction = reductions.get(output.row.dataset.trip);
        const ready = settings.hourlyRateEur !== null && settings.weeklyHours !== null && reduction !== null;
        const amount = ready ? weekdays(output.row) * settings.weeklyHours / 5 * settings.hourlyRateEur * reduction / 100 * 4.35 : null;
        const valid = amount !== null && Number.isFinite(amount);
        output.income.textContent = valid ? format(amount) : "—";
        output.combined.textContent = valid ? format(Number(output.row.dataset.cash) + amount) : "—";
      }
    };
    const input = (label, value, maximum, change, allowZero = false) => {
      const element = document.createElement("input");
      element.type = "number";
      element.inputMode = "decimal";
      element.min = "0";
      element.max = String(maximum);
      element.step = "any";
      element.autocomplete = "off";
      element.setAttribute("aria-label", label);
      element.value = value === null ? "" : String(value);
      element.style.cssText = "max-width:180px;width:100%;padding:8px;border:1px solid #dce1d7;border-radius:4px";
      element.addEventListener("input", () => {
        if (!settings) return;
        change(number(element.value, maximum, allowZero));
        refresh();
      });
      fields.push(element);
      return element;
    };
    const panel = document.createElement("form");
    panel.className = "panel";
    panel.dataset.private = "";
    panel.autocomplete = "off";
    panel.style.marginTop = "20px";
    panel.addEventListener("submit", event => event.preventDefault());
    const heading = document.createElement("h3");
    heading.textContent = "Private calculation";
    const explanation = document.createElement("p");
    explanation.textContent = "Enter weekly hours and a work reduction for each trip. These inputs are used only on this page and cleared when you leave or reload.";
    panel.append(heading, explanation);
    const controls = document.createElement("div");
    controls.style.cssText = "display:flex;flex-wrap:wrap;gap:18px;margin:18px 0";
    for (const [label, key, maximum] of [["Hourly rate (EUR)", "hourlyRateEur", Number.MAX_SAFE_INTEGER], ["Hours per week", "weeklyHours", 168]]) {
      const wrap = document.createElement("label");
      wrap.style.cssText = "display:grid;gap:6px";
      wrap.append(document.createTextNode(label), input(label, settings[key], maximum, value => { settings[key] = value; }));
      controls.append(wrap);
    }
    panel.append(controls);
    const calculation = document.createElement("p");
    calculation.className = "small";
    calculation.textContent = "Estimate: weekdays × weekly hours ÷ 5 × hourly rate × reduction × 4.35 PLN/EUR. Both travel dates are included; public holidays are not deducted.";
    panel.append(calculation);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "pill";
    close.textContent = "Hide and clear calculation";
    close.addEventListener("click", clearPrivate);
    panel.append(close);
    const box = table.closest(".tablebox");
    box.before(panel);

    for (const label of ["Work reduction (%)", "Income reduction", "Cash + income reduction"]) {
      const cell = document.createElement("th");
      cell.dataset.private = "";
      cell.textContent = label;
      table.tHead.rows[0].append(cell);
    }
    for (const row of rows) {
      const control = document.createElement("td");
      const income = document.createElement("td");
      const combined = document.createElement("td");
      for (const cell of [control, income, combined]) cell.dataset.private = "";
      const label = "Work reduction for " + row.querySelector("a").textContent;
      control.append(input(label, reductions.get(row.dataset.trip), 100, value => reductions.set(row.dataset.trip, value), true));
      row.append(control, income, combined);
      outputs.push({ row, income, combined });
    }

    function restored(event) { if (event.persisted) clearPrivate(); }
    function clearPrivate() {
      if (settings) {
        settings.hourlyRateEur = null;
        settings.weeklyHours = null;
        settings.lossPercent = null;
      }
      settings = null;
      reductions.clear();
      for (const field of fields) field.value = "";
      for (const output of outputs) {
        output.income.textContent = "";
        output.combined.textContent = "";
      }
      document.querySelectorAll("[data-private]").forEach(element => element.remove());
      fields.length = 0;
      outputs.length = 0;
      window.removeEventListener("pagehide", clearPrivate);
      window.removeEventListener("pageshow", restored);
      clearCurrent = () => {};
    }
    window.addEventListener("pagehide", clearPrivate);
    window.addEventListener("pageshow", restored);
    clearCurrent = clearPrivate;
    refresh();
  }
  window.addEventListener("travel-private-input", showPrivateCalculation);
  showPrivateCalculation();
})();
