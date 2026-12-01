"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import TradingViewChart from "@/components/TradingViewChart";
import { CHART_STUDIES } from "@/lib/chartStudies";
import {
  MAX_CHARTS, defaultState, loadCharts, saveCharts, resolveSymbol, symbolLabel,
} from "@/lib/chartsStore";

// Chart workspace: a watchlist plus 1-4 TradingView charts side by side. Click a chart's title bar to
// make it the active one, then click a watchlist symbol to load it there. Typing a symbol inside a
// chart still works, but TradingView doesn't report that back, so the watchlist is what we keep.
export default function Charts() {
  const [st, setSt] = useState(null); // null until localStorage has been read (no server/client mismatch)
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");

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

  const load = (tv) => {
    const cells = st.cells.slice();
    cells[st.active] = tv;
    update({ cells });
  };

  const remove = (tv) => update({ watchlist: st.watchlist.filter((x) => x !== tv) });
  const reset = () => setSt(saveCharts(defaultState()));

  const shown = st.cells.slice(0, st.layout);

  return (
    <div className="wrap charts-wrap">
      <div className="detail-head">
        <Link href="/" className="back">← Back to scanner</Link>
        <div className="seg" role="group" aria-label="Number of charts">
          {Array.from({ length: MAX_CHARTS }, (_, i) => i + 1).map((n) => (
            <button key={n} className={st.layout === n ? "active" : ""} onClick={() => update({ layout: n, active: Math.min(st.active, n - 1) })}>
              {n === 1 ? "1 chart" : `${n} charts`}
            </button>
          ))}
        </div>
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
          <div className="wl-note">Saved in this browser only.</div>
        </aside>

        <div className={`chart-cells cells-${st.layout}`}>
          {shown.map((tv, i) => (
            <div key={i} className={`chart-cell ${st.active === i ? "active" : ""}`}>
              <button className="cell-bar" onClick={() => update({ active: i })} aria-pressed={st.active === i}>
                <span>Chart {i + 1}</span>
                <b>{tv}</b>
                {st.active === i ? <em>active — click a watchlist symbol to load it here</em> : null}
              </button>
              <TradingViewChart symbol={tv} interval="15" height={st.layout === 1 ? 640 : 440} studies={CHART_STUDIES} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
