// Chart workspace state (watchlist, layout, which symbol sits in each chart). Lives in this browser's
// localStorage; the embedded TradingView widget has no account of its own to save a watchlist to.
import { FOREX } from "@/lib/universe";

const KEY = "paldo.charts.v1";
export const MAX_CHARTS = 4;
// Split layouts: how many charts each one shows. 2v = side by side, 2h = stacked, 3 = one tall + two stacked.
export const LAYOUTS = { "1": 1, "2v": 2, "2h": 2, "3": 3, "4": 4 };
export const INTERVALS = [
  ["1", "1m"], ["5", "5m"], ["15", "15m"], ["60", "1h"], ["240", "4h"], ["D", "1D"], ["W", "1W"],
];
export const CHARTS_EVENT = "paldo:charts";

const DEFAULT_WATCHLIST = ["BINANCE:BTCUSDT", "BINANCE:ETHUSDT", "OANDA:XAUUSD", "FX:EURUSD"];

export function defaultState() {
  return {
    watchlist: DEFAULT_WATCHLIST.slice(),
    layout: "1",
    cells: DEFAULT_WATCHLIST.slice(),
    intervals: ["15", "15", "15", "15"],
    sync: { symbol: false, interval: false },
    split: { c: 0.5, r: 0.5 }, // divider positions (share of the width / height given to the first chart)
    active: 0,
  };
}

// "BTC", "ethusdt", "EURUSD", "XAUUSD" or a full "EXCHANGE:SYMBOL" -> a TradingView symbol, or null.
export function resolveSymbol(input) {
  const raw = String(input || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!raw) return null;
  if (raw.includes(":")) return /^[A-Z0-9_.-]+:[A-Z0-9_.!-]+$/.test(raw) ? raw : null;
  if (!/^[A-Z0-9.]{2,15}$/.test(raw)) return null;
  if (raw === "XAUUSD") return "OANDA:XAUUSD";
  if (FOREX.some((f) => f.s === raw)) return `FX:${raw}`;
  return `BINANCE:${raw.endsWith("USDT") ? raw : raw + "USDT"}`;
}

export const symbolLabel = (tv) => tv.split(":").pop();

const frac = (v, d) => (typeof v === "number" && v >= 0.15 && v <= 0.85 ? v : d);

function clean(s) {
  const d = defaultState();
  const list = Array.isArray(s?.watchlist) ? s.watchlist.filter((x) => typeof x === "string").slice(0, 60) : d.watchlist;
  // Older saves stored the chart count (1-4); map it onto the split layouts.
  const legacy = { 1: "1", 2: "2v", 3: "3", 4: "4" };
  const layout = LAYOUTS[s?.layout] ? s.layout : legacy[s?.layout] || d.layout;
  const cells = Array.from({ length: MAX_CHARTS }, (_, i) =>
    typeof s?.cells?.[i] === "string" && s.cells[i] ? s.cells[i] : list[i] || list[0] || d.cells[i]);
  const intervals = Array.from({ length: MAX_CHARTS }, (_, i) =>
    INTERVALS.some(([v]) => v === s?.intervals?.[i]) ? s.intervals[i] : d.intervals[i]);
  const active = Number.isInteger(s?.active) && s.active >= 0 && s.active < LAYOUTS[layout] ? s.active : 0;
  return {
    watchlist: list, layout, cells, intervals, active,
    sync: { symbol: !!s?.sync?.symbol, interval: !!s?.sync?.interval },
    split: { c: frac(s?.split?.c, 0.5), r: frac(s?.split?.r, 0.5) },
  };
}

export function loadCharts() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return defaultState();
  }
}

export function saveCharts(state) {
  const next = clean(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHARTS_EVENT));
  } catch {}
  return next;
}

export function inWatchlist(tv) {
  return loadCharts().watchlist.includes(tv);
}

// Adds when absent, removes when present. Returns whether it's in the watchlist afterwards.
export function toggleWatchlist(tv) {
  const s = loadCharts();
  const has = s.watchlist.includes(tv);
  saveCharts({ ...s, watchlist: has ? s.watchlist.filter((x) => x !== tv) : [...s.watchlist, tv] });
  return !has;
}
