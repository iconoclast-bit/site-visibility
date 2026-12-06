/**
 * Pilot gate (owner only). Deterministic, like schedule.ts and amc.ts: every
 * day count, week boundary and verdict is computed here, never by an LLM.
 *
 * Gate (docs/fde pilot plan): the supervisor posts on at least 5 of 7 days, and
 * client "chasing" messages fall by at least 50% against the pre-pilot baseline.
 */
import { addDays, diffDays, minDate } from "./dates";
import type { Checkin, ISODate, PilotSetup } from "./types";

export const MIN_POSTING_DAYS = 5; // per 7-day pilot week
export const TARGET_REDUCTION = 0.5; // chasing down by at least half

export type Verdict = "not_started" | "on_track" | "at_risk" | "pass" | "fail" | "needs_data";

export const VERDICT_LABEL: Record<Verdict, string> = {
  not_started: "Not started", on_track: "On track", at_risk: "At risk", pass: "Passed", fail: "Missed", needs_data: "Needs data",
};
export const VERDICT_TONE: Record<Verdict, "ok" | "warn" | "bad" | "info" | "idle"> = {
  not_started: "info", on_track: "ok", at_risk: "warn", pass: "ok", fail: "bad", needs_data: "idle",
};

export interface PilotWeek {
  index: number; // 1-based
  start: ISODate;
  end: ISODate;
  complete: boolean; // the whole week is in the past (today is not part of it)
  days: { date: ISODate; posted: boolean; future: boolean }[];
  posted: number;
  /** Days still open in this week on which a post could land (today counts if nothing was posted yet). */
  openDays: number;
  needed: number; // more posting days needed to reach MIN_POSTING_DAYS
  verdict: "pass" | "fail" | "on_track" | "at_risk" | "not_started";
  chases: number; // chasing messages logged in this week
  chaseDaysLogged: number;
}

export interface PilotGate {
  start: ISODate;
  end: ISODate;
  dayOfPilot: number; // 1-based, clamped to the pilot length; 0 before it starts
  weeks: PilotWeek[];
  posting: { verdict: Verdict; daysPosted: number; daysElapsed: number };
  chasing: {
    verdict: Verdict;
    baselinePerWeek: number | null;
    total: number;
    daysLogged: number;
    daysElapsed: number;
    perWeek: number | null; // total / daysLogged * 7, only over days the owner actually logged
    reduction: number | null; // 1 - perWeek / baseline (0.62 = down 62%)
    unloggedDays: ISODate[]; // elapsed days with no entry (not the same as zero)
  };
  overall: Verdict;
}

/**
 * A day counts as "posted" when the project has at least one check-in dated that
 * IST day, pending or approved: the gate measures the supervisor habit, not Aarav's
 * approval speed. `checkins` must belong to one project.
 */
export function computePilotGate(pilot: PilotSetup, checkins: Checkin[], today: ISODate): PilotGate {
  const weeksN = Math.max(1, pilot.weeks);
  const start = pilot.startDate;
  const end = addDays(start, weeksN * 7 - 1);
  const lastElapsed = today < start ? null : minDate(today, end); // last day that has begun
  const postedDates = new Set(checkins.map((c) => c.date));
  const log = new Map<ISODate, number>();
  for (const e of pilot.chaseLog) log.set(e.date, e.count); // one entry per day; a later write wins

  const weeks: PilotWeek[] = [];
  for (let k = 0; k < weeksN; k++) {
    const ws = addDays(start, k * 7);
    const we = addDays(ws, 6);
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(ws, i);
      return { date, posted: date <= today && postedDates.has(date), future: date > today };
    });
    const posted = days.filter((d) => d.posted).length;
    const complete = we < today;
    const openDays = days.filter((d) => d.future || (d.date === today && !d.posted)).length;
    const needed = Math.max(0, MIN_POSTING_DAYS - posted);
    let verdict: PilotWeek["verdict"];
    if (ws > today) verdict = "not_started";
    else if (needed === 0) verdict = "pass";
    else if (complete || needed > openDays) verdict = "fail"; // cannot reach 5 any more
    else verdict = needed === openDays ? "at_risk" : "on_track"; // no slack left = at risk
    const inWeek = [...log].filter(([d]) => d >= ws && d <= we && d <= today);
    weeks.push({
      index: k + 1, start: ws, end: we, complete, days, posted, openDays, needed, verdict,
      chases: inWeek.reduce((n, [, c]) => n + c, 0),
      chaseDaysLogged: inWeek.length,
    });
  }

  const started = weeks.filter((w) => w.verdict !== "not_started");
  const daysElapsed = lastElapsed ? diffDays(lastElapsed, start) + 1 : 0;
  const daysPosted = started.reduce((n, w) => n + w.posted, 0);
  let posting: Verdict;
  if (!lastElapsed) posting = "not_started";
  else if (started.some((w) => w.verdict === "fail")) posting = "fail"; // every week must reach 5 of 7
  else if (weeks.every((w) => w.verdict === "pass")) posting = "pass";
  else posting = started.some((w) => w.verdict === "at_risk") ? "at_risk" : "on_track";

  // Chasing: rate over the days the owner logged (a missing day is unknown, not zero).
  const elapsedDates = Array.from({ length: daysElapsed }, (_, i) => addDays(start, i));
  const logged = elapsedDates.filter((d) => log.has(d));
  const total = logged.reduce((n, d) => n + (log.get(d) ?? 0), 0);
  const perWeek = logged.length ? (total / logged.length) * 7 : null;
  const baseline = pilot.baselineChasesPerWeek;
  const reduction = perWeek !== null && baseline ? 1 - perWeek / baseline : null;
  const pilotOver = today > end;
  let chasing: Verdict;
  if (!lastElapsed) chasing = "not_started";
  else if (!baseline || reduction === null) chasing = "needs_data"; // no baseline, a zero baseline, or nothing logged
  else if (reduction >= TARGET_REDUCTION) chasing = pilotOver ? "pass" : "on_track";
  else chasing = pilotOver ? "fail" : "at_risk";

  let overall: Verdict;
  if (!lastElapsed) overall = "not_started";
  else if (posting === "fail" || chasing === "fail") overall = "fail";
  else if (posting === "pass" && chasing === "pass") overall = "pass";
  else if (chasing === "needs_data") overall = "needs_data";
  else overall = posting === "at_risk" || chasing === "at_risk" ? "at_risk" : "on_track";

  return {
    start, end,
    dayOfPilot: daysElapsed,
    weeks,
    posting: { verdict: posting, daysPosted, daysElapsed },
    chasing: { verdict: chasing, baselinePerWeek: baseline, total, daysLogged: logged.length, daysElapsed, perWeek, reduction, unloggedDays: elapsedDates.filter((d) => !log.has(d)) },
    overall,
  };
}
