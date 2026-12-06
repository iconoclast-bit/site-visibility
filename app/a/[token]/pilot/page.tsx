import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PilotCard, type PilotView } from "@/components/PilotCard";
import { Loading, TopBar } from "@/components/ui";
import { resolveToken } from "@/lib/auth";
import { fmtDate, plural, todayIST } from "@/lib/dates";
import { computePilotGate, MIN_POSTING_DAYS, VERDICT_LABEL, VERDICT_TONE, type PilotGate } from "@/lib/pilot";
import { getStore } from "@/lib/store";
import type { PilotSetup } from "@/lib/types";

export const metadata = { title: "Pilot gate" };

export default function Page({ params }: PageProps<"/a/[token]/pilot">) {
  return (
    <Suspense fallback={<Loading />}>
      <Pilot params={params} />
    </Suspense>
  );
}

const DAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];

/** Turn the computed gate into display strings. No date or verdict is decided here. */
function toView(pilot: PilotSetup, g: PilotGate, today: string): PilotView {
  const total = pilot.weeks * 7;
  const window = g.dayOfPilot === 0 ? `Starts ${fmtDate(g.start)} · ${plural(pilot.weeks, "week")}` : `${fmtDate(g.start)} to ${fmtDate(g.end)} · day ${Math.min(g.dayOfPilot, total)} of ${total}`;
  const c = g.chasing;
  let chasingLine: string;
  if (c.verdict === "not_started") chasingLine = "Log one number a day once the pilot starts.";
  else if (!c.baselinePerWeek) chasingLine = "Add the pre-pilot baseline (messages per week) to compare against.";
  else if (c.perWeek === null || c.reduction === null) chasingLine = `Baseline ${c.baselinePerWeek} a week. No days logged yet.`;
  else {
    const pct = Math.round(Math.abs(c.reduction) * 100);
    const dir = c.reduction >= 0 ? `down ${pct}%` : `up ${pct}%`;
    chasingLine = `${c.perWeek.toFixed(1)} a week vs ${c.baselinePerWeek} before the pilot (${dir}), from ${plural(c.daysLogged, "logged day")}.`;
  }
  const missing = c.unloggedDays.filter((d) => d < today); // today is not over yet
  const unlogged = missing.length ? `Not logged yet: ${missing.slice(-5).map(fmtDate).join(", ")}${missing.length > 5 ? ` and ${missing.length - 5} more` : ""}` : null;
  return {
    window,
    overall: { label: VERDICT_LABEL[g.overall], tone: VERDICT_TONE[g.overall] },
    posting: { label: VERDICT_LABEL[g.posting.verdict], tone: VERDICT_TONE[g.posting.verdict], line: g.posting.daysElapsed ? `Posted on ${g.posting.daysPosted} of ${plural(g.posting.daysElapsed, "day")} so far.` : "Nothing yet." },
    chasing: { label: VERDICT_LABEL[c.verdict], tone: VERDICT_TONE[c.verdict], line: chasingLine, unlogged },
    weeks: g.weeks.map((w) => ({
      index: w.index,
      range: `${fmtDate(w.start)} to ${fmtDate(w.end)}`,
      days: w.days.map((d) => ({ label: DAY_LETTER[new Date(d.date + "T00:00:00Z").getUTCDay()], title: `${fmtDate(d.date)}: ${d.future ? "to come" : d.posted ? "posted" : "no check-in"}`, posted: d.posted, future: d.future })),
      postedLine: w.verdict === "not_started" ? "Not started" : w.complete || w.needed === 0 ? `${w.posted} of 7 days` : `${w.posted} posted, needs ${w.needed} more in ${plural(w.openDays, "open day")}`,
      verdict: VERDICT_LABEL[w.verdict],
      tone: VERDICT_TONE[w.verdict],
      chases: w.verdict === "not_started" ? "" : `${plural(w.chases, "chasing message")} on ${plural(w.chaseDaysLogged, "logged day")}`,
    })),
    log: [...pilot.chaseLog].reverse(),
  };
}

async function Pilot({ params }: Pick<PageProps<"/a/[token]/pilot">, "params">) {
  const { token } = await params;
  await connection();
  const store = getStore();
  const who = await resolveToken(store, token);
  if (who?.role !== "owner") notFound();
  const today = todayIST();
  const [studio, projects, checkins] = await Promise.all([store.getStudio(), store.listProjects(), store.listCheckins()]);
  const rows = [...projects].sort((a, b) => Number(!!b.pilot) - Number(!!a.pilot));

  return (
    <main className="wrap stack">
      <TopBar title={studio.name} role="Owner" />
      <div>
        <Link href={`/a/${token}`} className="backlink">← All projects</Link>
        <h1>Pilot gate</h1>
        <p className="muted">
          The pilot passes when the supervisor posts on at least {MIN_POSTING_DAYS} of 7 days every week, and client messages chasing for status fall by half or more.
          A day counts as posted when a check-in arrives for it, approved or not. Only you see this page.
        </p>
      </div>
      {rows.map((p) => {
        const cs = checkins.filter((c) => c.projectId === p.id);
        const view = p.pilot ? toView(p.pilot, computePilotGate(p.pilot, cs, today), today) : null;
        const setup = p.pilot ? { startDate: p.pilot.startDate, weeks: p.pilot.weeks, baseline: p.pilot.baselineChasesPerWeek === null ? "" : String(p.pilot.baselineChasesPerWeek) } : null;
        return <PilotCard key={p.id} token={token} projectId={p.id} name={p.name} today={today} setup={setup} view={view} />;
      })}
      {!rows.length && <div className="card muted">No projects yet.</div>}
    </main>
  );
}
