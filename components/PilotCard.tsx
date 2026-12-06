"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText, sendJson } from "@/lib/clientApi";

/** Everything here is computed on the server by lib/pilot.ts; this component only shows it and sends forms. */
export interface PilotWeekView { index: number; range: string; days: { label: string; title: string; posted: boolean; future: boolean }[]; postedLine: string; verdict: string; tone: string; chases: string }
export interface PilotView {
  window: string; // "Mon 7 Dec to Sun 27 Dec · day 3 of 21"
  overall: { label: string; tone: string };
  posting: { label: string; tone: string; line: string };
  chasing: { label: string; tone: string; line: string; unlogged: string | null };
  weeks: PilotWeekView[];
  log: { date: string; count: number; note?: string }[]; // newest first
}
export interface PilotSetupForm { startDate: string; weeks: number; baseline: string }

export function PilotCard({ token, projectId, name, today, setup, view }: { token: string; projectId: string; name: string; today: string; setup: PilotSetupForm | null; view: PilotView | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState<PilotSetupForm>(setup ?? { startDate: today, weeks: 3, baseline: "" });
  const [entry, setEntry] = useState({ date: today, count: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const url = `/api/projects/${encodeURIComponent(projectId)}/pilot`;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = await sendJson(url, "PUT", { token, pilot: { startDate: f.startDate, weeks: Number(f.weeks), baselineChasesPerWeek: f.baseline.trim() === "" ? null : Number(f.baseline) } });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: errorText(r.data) });
    setEditing(false); setMsg({ ok: true, text: "Pilot saved ✓" });
    router.refresh();
  }

  async function logChases(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const r = await sendJson(`${url}/chases`, "POST", { token, date: entry.date, count: Number(entry.count), note: entry.note });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: errorText(r.data) });
    setEntry({ date: today, count: "", note: "" }); setMsg({ ok: true, text: "Saved ✓" });
    router.refresh();
  }

  return (
    <section className="card stack-sm" aria-label={`${name} pilot`} data-testid={`pilot-${projectId}`}>
      <div className="row between">
        <h2 style={{ margin: 0 }}>{name}</h2>
        {view && <span className={`badge ${view.overall.tone}`} data-testid="pilot-overall">{view.overall.label}</span>}
      </div>
      {view && <p className="small muted" style={{ margin: 0 }} data-testid="pilot-window">{view.window}</p>}

      {view && !editing && (
        <>
          <div className="row between" style={{ marginTop: 6 }}>
            <h3 style={{ margin: 0 }}>Supervisor posts (5 of 7 days each week)</h3>
            <span className={`badge ${view.posting.tone}`} data-testid="pilot-posting">{view.posting.label}</span>
          </div>
          <p className="small" style={{ margin: 0 }}>{view.posting.line}</p>
          {view.weeks.map((w) => (
            <div key={w.index} className="pilot-week" data-testid="pilot-week">
              <div className="small strong">Week {w.index} <span className="muted">· {w.range}</span></div>
              <div className="pilot-dots" aria-label={`Week ${w.index}: ${w.postedLine}`}>
                {w.days.map((d) => <span key={d.title} title={d.title} className={`pilot-dot${d.posted ? " on" : ""}${d.future ? " future" : ""}`}>{d.label}</span>)}
              </div>
              <div className="small"><span className={`badge ${w.tone}`}>{w.verdict}</span>{w.chases && <> {w.postedLine} · <span className="muted">{w.chases}</span></>}</div>
            </div>
          ))}

          <div className="row between" style={{ marginTop: 10 }}>
            <h3 style={{ margin: 0 }}>Client chasing (down 50% or more)</h3>
            <span className={`badge ${view.chasing.tone}`} data-testid="pilot-chasing">{view.chasing.label}</span>
          </div>
          <p className="small" style={{ margin: 0 }} data-testid="pilot-chasing-line">{view.chasing.line}</p>
          {view.chasing.unlogged && <p className="small" style={{ margin: 0, color: "var(--warn)", fontWeight: 600 }} data-testid="pilot-unlogged">{view.chasing.unlogged}</p>}

          <form onSubmit={logChases} className="stack-sm" data-testid="chase-form">
            <label className="field-label" htmlFor={`chase-date-${projectId}`} style={{ marginTop: 0 }}>Client messages chasing for status that day (0 is fine)</label>
            <div className="grid cols-2">
              <input id={`chase-date-${projectId}`} type="date" className="input" value={entry.date} max={today} onChange={(e) => setEntry({ ...entry, date: e.target.value })} required data-testid="chase-date" />
              <input type="number" inputMode="numeric" min={0} max={200} className="input" value={entry.count} onChange={(e) => setEntry({ ...entry, count: e.target.value })} placeholder="How many" aria-label="How many chasing messages" required data-testid="chase-count" />
            </div>
            <input className="input" value={entry.note} onChange={(e) => setEntry({ ...entry, note: e.target.value })} placeholder="Note (optional, only you see it)" maxLength={200} aria-label="Note" />
            <div><button type="submit" className="btn small" disabled={busy || entry.count === ""} data-testid="chase-add">Save count</button></div>
          </form>
          {view.log.length > 0 && (
            <details>
              <summary className="small">Logged days ({view.log.length})</summary>
              {view.log.map((x) => <div className="small" key={x.date}>{x.date}: <span className="strong">{x.count}</span>{x.note ? ` · ${x.note}` : ""}</div>)}
            </details>
          )}
          <div><button type="button" className="btn small" onClick={() => setEditing(true)} data-testid="pilot-edit">Edit pilot</button></div>
        </>
      )}

      {!setup && !editing && (
        <div className="row between">
          <span className="muted small">Not in the pilot.</span>
          <button type="button" className="btn small" onClick={() => setEditing(true)} data-testid="pilot-add">Add to pilot</button>
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="stack-sm" data-testid="pilot-form">
          {!setup && <p className="muted small" style={{ margin: 0 }}>Set the first day and the baseline you counted from WhatsApp before the pilot.</p>}
          <div className="grid cols-2">
            <div><label className="field-label" htmlFor={`p-start-${projectId}`} style={{ marginTop: 0 }}>Pilot day 1</label><input id={`p-start-${projectId}`} type="date" className="input" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} required data-testid="pilot-start" /></div>
            <div><label className="field-label" htmlFor={`p-weeks-${projectId}`} style={{ marginTop: 0 }}>Weeks</label><input id={`p-weeks-${projectId}`} type="number" inputMode="numeric" min={1} max={8} className="input" value={f.weeks} onChange={(e) => setF({ ...f, weeks: Number(e.target.value) })} data-testid="pilot-weeks" /></div>
          </div>
          <div><label className="field-label" htmlFor={`p-base-${projectId}`} style={{ marginTop: 0 }}>Baseline: chasing messages per week before the pilot (leave empty if not counted yet)</label><input id={`p-base-${projectId}`} type="number" inputMode="decimal" min={0} step="0.1" className="input" value={f.baseline} onChange={(e) => setF({ ...f, baseline: e.target.value })} data-testid="pilot-baseline" /></div>
          <div className="row">
            <button type="submit" className="btn primary small" disabled={busy} data-testid="pilot-save">{busy ? "Saving…" : setup ? "Save" : "Start tracking"}</button>
            <button type="button" className="btn small" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      )}
      {msg && <p className={msg.ok ? "small" : "err"} role="status" data-testid="pilot-msg">{msg.text}</p>}
    </section>
  );
}
