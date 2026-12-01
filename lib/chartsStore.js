// Chart workspace state (watchlist, layout, which symbol sits in each chart). Lives in this browser's
// localStorage; the embedded TradingView widget has no account of its own to save a watchlist to.
import { FOREX } from "@/lib/universe";

const KEY = "paldo.charts.v1";
export const MAX_CHARTS = 4;
export const CHARTS_EVENT = "paldo:charts";

const DEFAULT_WATCHLIST = ["BINANCE:BTCUSDT", "BINANCE:ETHUSDT", "OANDA:XAUUSD", "FX:EURUSD"];

export function defaultState() {
  return { watchlist: DEFAULT_WATCHLIST.slice(), layout: 1, cells: DEFAULT_WATCHLIST.slice(), active: 0 };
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

function clean(s) {
  const d = defaultState();
  const list = Array.isArray(s?.watchlist) ? s.watchlist.filter((x) => typeof x === "string").slice(0, 60) : d.watchlist;
  const layout = Number.isInteger(s?.layout) && s.layout >= 1 && s.layout <= MAX_CHARTS ? s.layout : d.layout;
  const cells = Array.from({ length: MAX_CHARTS }, (_, i) =>
    typeof s?.cells?.[i] === "string" && s.cells[i] ? s.cells[i] : list[i] || list[0] || d.cells[i]);
  const active = Number.isInteger(s?.active) && s.active >= 0 && s.active < layout ? s.active : 0;
  return { watchlist: list, layout, cells, active };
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
