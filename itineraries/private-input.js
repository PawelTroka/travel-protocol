(function privateTripInput() {
  "use strict";
  const keys = ["hourlyRateEur", "weeklyHours", "lossPercent"];
  let pending = null;
  const number = (raw, maximum, allowZero = false) => {
    if (typeof raw !== "string" || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim())) return null;
    const value = Number(raw);
    return Number.isFinite(value) && (allowZero ? value >= 0 : value > 0) && value <= maximum ? value : null;
  };
  const exposeInput = () => Object.defineProperty(window, "takePrivateTripInput", {
    configurable: true,
    value() {
      const result = pending;
      pending = null;
      delete window.takePrivateTripInput;
      return result;
    }
  });
  const captureInput = () => { try {
    const url = new URL(window.location.href);
    const query = url.searchParams;
    const fragment = new URLSearchParams(url.hash.slice(1));
    const cleanQuery = keys.some(key => query.has(key));
    const cleanFragment = keys.some(key => fragment.has(key));
    if (!cleanQuery && !cleanFragment) return false;
    const read = key => {
      const source = fragment.has(key) ? fragment : query;
      return source.getAll(key).length === 1 ? source.get(key) : null;
    };
    const hourlyRateEur = number(read("hourlyRateEur"), Number.MAX_SAFE_INTEGER);
    const weeklyHours = number(read("weeklyHours"), 168);
    const lossPercent = number(read("lossPercent"), 100, true);
    keys.forEach(key => { query.delete(key); fragment.delete(key); });
    if (cleanFragment) url.hash = fragment.toString();
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    pending = hourlyRateEur !== null ? { hourlyRateEur, weeklyHours, lossPercent } : null;
    exposeInput();
    return true;
  } catch {
    pending = null;
    return false;
  }};
  captureInput();
  // Migrate only this guide's saved, non-financial selections.
  for (const slug of ["sri-lanka", "taiwan", "kenya", "gambia", "zanzibar", "cabo-verde"]) {
    try {
      const key = "travel-protocol-" + slug + "-2026";
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const state = JSON.parse(raw);
      const selected = Object.fromEntries(Object.entries(state?.selected || {}).filter(([, value]) => typeof value === "boolean"));
      const hotels = Object.fromEntries(Object.entries(state?.hotels || {}).filter(([, value]) => /^(?:0|[1-9]\d*)$/.test(String(value))));
      localStorage.setItem(key, JSON.stringify({ selected, hotels, valueMode: state?.valueMode !== false }));
    } catch { /* Storage is optional. */ }
  }
  window.addEventListener("hashchange", () => {
    if (captureInput()) window.dispatchEvent(new Event("travel-private-input"));
  });
  const clearPending = () => { pending = null; delete window.takePrivateTripInput; };
  window.addEventListener("pagehide", clearPending);
  window.addEventListener("pageshow", event => { if (event.persisted) clearPending(); });
})();
