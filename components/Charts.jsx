"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import TradingViewChart from "@/components/TradingViewChart";
import { CHART_STUDIES } from "@/lib/chartStudies";
import {
  LAYOUTS, INTERVALS, defaultState, loadCharts, saveCharts, resolveSymbol, symbolLabel,
} from "@/lib/chartsStore";

const LAYOUT_BTNS = [
  ["1", "▭", "Single chart"],
  ["2v", "◫", "Two charts, side by side"],
  ["2h", "⬓", "Two charts, stacked"],
  ["3", "◧", "Three charts: one tall, two stacked"],
  ["4", "⊞", "Four charts, 2 × 2"],
];

// Chart workspace: a watchlist plus 1-4 TradingView charts in a split layout with draggable dividers.
// Click a chart's title bar to make it the active one, then click a watchlist symbol to load it there.
// Sync (optional): with "Sync symbol" every chart follows the symbol you load; with "Sync timeframe"
// every chart follows the timeframe you pick. The embedded TradingView widget is a closed iframe, so
// it can't share crosshair or scroll position between charts, and it doesn't report symbol/timeframe
// changes made inside it. That's why symbol and timeframe are driven from this page.
export default function Charts() {
  const [st, setSt] = useState(null); // null until localStorage has been read (no server/client mismatch)
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");
  const bodyRef = useRef(null);

  useEffect(() => {
    let s = loadCharts();
    // /charts?symbol=BINANCE:BTCUSDT opens that symbol in the active chart (and keeps it in the watchlist).
    const want = resolveSymbol(new URLSearchParams(window.location.search).get("symbol"));
    if (want) {
      const cells = s.cells.slice();
      cells[s.active] = want;
      s = { ...s, cells, watchlist: s.watchlist.includes(want) ? s.watchlist : [...s.watchlist, want] };
      window.history.replaceState(null, "", "/charts");
    }
    setSt(saveCharts(s));
  }, []);

  const update = useCallback((patch) => setSt((cur) => saveCharts({ ...cur, ...patch })), []);

  if (!st) return <div className="wrap"><div className="notice">Loading charts…</div></div>;

  const add = (e) => {
    e.preventDefault();
    const tv = resolveSymbol(draft);
    if (!tv) { setErr("Type a symbol like BTC, ETHUSDT, EURUSD or BINANCE:SOLUSDT."); return; }
    setErr("");
    setDraft("");
    if (!st.watchlist.includes(tv)) update({ watchlist: [...st.watchlist, tv] });
  };

  const count = LAYOUTS[st.layout];

  // With symbol sync on, a symbol loads into every visible chart; otherwise just the active one.
  const load = (tv) => {
    const cells = st.cells.slice();
    if (st.sync.symbol) for (let i = 0; i < count; i++) cells[i] = tv;
    else cells[st.active] = tv;
    update({ cells });
  };

  const setInterval_ = (i, v) => {
    const intervals = st.intervals.slice();
    if (st.sync.interval) for (let k = 0; k < count; k++) intervals[k] = v;
    else intervals[i] = v;
    update({ intervals });
  };

  // Turning a sync on makes every chart match the active one straight away.
  const toggleSync = (key) => {
    const on = !st.sync[key];
    const patch = { sync: { ...st.sync, [key]: on } };
    if (on && key === "symbol") patch.cells = st.cells.map((c, i) => (i < count ? st.cells[st.active] : c));
    if (on && key === "interval") patch.intervals = st.intervals.map((c, i) => (i < count ? st.intervals[st.active] : c));
    update(patch);
  };

  // Drag a divider: while dragging only the local state moves; the layout is saved on release.
  const startDrag = (axis) => (e) => {
    e.preventDefault();
    const el = bodyRef.current;
    const box = el.getBoundingClientRect();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    el.classList.add("dragging");
    const move = (ev) => {
      const v = axis === "c" ? (ev.clientX - box.left) / box.width : (ev.clientY - box.top) / box.height;
      const clamped = Math.min(0.8, Math.max(0.2, v));
      setSt((cur) => ({ ...cur, split: { ...cur.split, [axis]: clamped } }));
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      el.classList.remove("dragging");
      setSt((cur) => saveCharts(cur));
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };
  const resetSplit = () => update({ split: { c: 0.5, r: 0.5 } });

  const remove = (tv) => update({ watchlist: st.watchlist.filter((x) => x !== tv) });
  const reset = () => setSt(saveCharts(defaultState()));

  const shown = st.cells.slice(0, count);
  const vDivider = st.layout === "2v" || st.layout === "3" || st.layout === "4";
  const hDivider = st.layout === "2h" || st.layout === "3" || st.layout === "4";
  const gridVars = {
    "--c1": `${st.split.c * 100}fr`, "--c2": `${(1 - st.split.c) * 100}fr`,
    "--r1": `${st.split.r * 100}fr`, "--r2": `${(1 - st.split.r) * 100}fr`,
  };

  return (
    <div className="wrap charts-wrap">
      <div className="detail-head">
        <Link href="/" className="back">← Back to scanner</Link>
        <div className="seg" role="group" aria-label="Chart layout">
          {LAYOUT_BTNS.map(([id, glyph, label]) => (
            <button key={id} className={st.layout === id ? "active" : ""} title={label} aria-label={label}
              onClick={() => update({ layout: id, active: Math.min(st.active, LAYOUTS[id] - 1) })}>
              {glyph}
            </button>
          ))}
        </div>
        <label className="sync" title="Loading a watchlist symbol changes every chart">
          <input type="checkbox" checked={st.sync.symbol} onChange={() => toggleSync("symbol")} /> Sync symbol
        </label>
        <label className="sync" title="Changing one chart's timeframe changes them all">
          <input type="checkbox" checked={st.sync.interval} onChange={() => toggleSync("interval")} /> Sync timeframe
        </label>
        <button className="btn" style={{ padding: "6px 10px", fontSize: 12 }} onClick={resetSplit} title="Put the dividers back in the middle">
          Even split
        </button>
        <button className="btn" style={{ marginLeft: "auto", padding: "6px 10px", fontSize: 12 }} onClick={reset} title="Restore the default watchlist and layout">
          Reset
        </button>
      </div>

      <div className="charts-body">
        <aside className="watchlist" aria-label="Watchlist">
          <div className="idea-h">Watchlist</div>
          <form onSubmit={add} className="wl-add">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add symbol, e.g. SOL"
              aria-label="Add a symbol to the watchlist"
              maxLength={40}
            />
            <button className="btn" type="submit">Add</button>
          </form>
          {err ? <div className="wl-err">{err}</div> : null}
          <ul className="wl-list">
            {st.watchlist.map((tv) => {
              const onActive = st.cells[st.active] === tv;
              return (
                <li key={tv} className={onActive ? "on" : ""}>
                  <button className="wl-sym" onClick={() => load(tv)} title={`Open ${tv} in chart ${st.active + 1}`}>
                    <b>{symbolLabel(tv)}</b>
                    <small>{tv.split(":")[0]}</small>
                  </button>
                  <button className="wl-x" onClick={() => remove(tv)} aria-label={`Remove ${tv}`}>✕</button>
                </li>
              );
            })}
          </ul>
          {!st.watchlist.length ? <div className="wl-empty">Nothing here yet. Add a symbol above, or star one on an asset page.</div> : null}
          <div className="wl-note">
            Saved in this browser only. Sync covers symbol and timeframe; TradingView's embedded chart can't share the crosshair or scroll position between charts.
          </div>
        </aside>

        <div ref={bodyRef} className={`chart-cells lay-${st.layout}`} style={gridVars}>
          {shown.map((tv, i) => (
            <div key={i} className={`chart-cell p${i + 1} ${st.active === i ? "active" : ""}`}>
              <div className="cell-bar">
                <button className="cell-pick" onClick={() => update({ active: i })} aria-pressed={st.active === i}>
                  <span>Chart {i + 1}</span>
                  <b>{tv}</b>
                  {st.active === i ? <em>active</em> : null}
                </button>
                <select value={st.intervals[i]} onChange={(e) => setInterval_(i, e.target.value)} aria-label={`Timeframe for chart ${i + 1}`}>
                  {INTERVALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div className="cell-body">
                <TradingViewChart symbol={tv} interval={st.intervals[i]} height="100%" studies={CHART_STUDIES}
                  allowSymbolChange={!st.sync.symbol} />
              </div>
            </div>
          ))}
          {vDivider ? <div className="divider dv" role="separator" aria-orientation="vertical" title="Drag to resize" onPointerDown={startDrag("c")} onDoubleClick={resetSplit} /> : null}
          {hDivider ? <div className="divider dh" role="separator" aria-orientation="horizontal" title="Drag to resize" onPointerDown={startDrag("r")} onDoubleClick={resetSplit} /> : null}
        </div>
      </div>
    </div>
  );
}
