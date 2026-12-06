import { describe, expect, it } from "vitest";
import { computePilotGate } from "@/lib/pilot";
import { addDays } from "@/lib/dates";
import type { PilotSetup } from "@/lib/types";
import { ck, w } from "./helpers";

const S = "2026-12-07"; // a Monday
const d = (n: number) => addDays(S, n); // day index from the start, 0-based
const pilot = (over: Partial<PilotSetup> = {}): PilotSetup => ({ startDate: S, weeks: 3, baselineChasesPerWeek: 10, chaseLog: [], ...over });
const posts = (...days: number[]) => days.map((n) => ck(d(n), [w("civil", 50)]));
const logEvery = (fromDay: number, toDay: number, count: number) =>
  Array.from({ length: toDay - fromDay + 1 }, (_, i) => ({ date: d(fromDay + i), count }));

describe("posting days", () => {
  it("is not started before day 1", () => {
    const g = computePilotGate(pilot(), posts(), d(-1));
    expect(g).toMatchObject({ dayOfPilot: 0, overall: "not_started", posting: { verdict: "not_started" } });
  });

  it("counts distinct IST days, pending check-ins included, two posts on one day once", () => {
    const cs = [...posts(0, 1, 1), ck(d(2), [w("civil", 60)], { review: "pending" })];
    const g = computePilotGate(pilot(), cs, d(2));
    expect(g.weeks[0].posted).toBe(3);
    expect(g.posting).toMatchObject({ daysPosted: 3, daysElapsed: 3 });
  });

  it("ignores check-ins outside the pilot window", () => {
    const g = computePilotGate(pilot({ weeks: 1 }), posts(-1, 0, 7), d(8));
    expect(g.weeks[0].posted).toBe(1);
  });

  it("passes a week at 5 of 7 and fails at 4 of 7 once the week is over", () => {
    expect(computePilotGate(pilot({ weeks: 1 }), posts(0, 1, 2, 3, 4), d(7)).weeks[0].verdict).toBe("pass");
    expect(computePilotGate(pilot({ weeks: 1 }), posts(0, 1, 2, 3), d(7)).weeks[0].verdict).toBe("fail");
  });

  it("calls a week failed as soon as 5 is out of reach, not only at its end", () => {
    // 1 post in the first 4 days, today (day 4) not posted: 3 days open, needs 4.
    const g = computePilotGate(pilot(), posts(0), d(4));
    expect(g.weeks[0]).toMatchObject({ posted: 1, openDays: 3, needed: 4, verdict: "fail" });
    expect(g.posting.verdict).toBe("fail");
  });

  it("is at risk when every remaining day is needed, on track with slack", () => {
    expect(computePilotGate(pilot(), posts(0, 1), d(4)).weeks[0]).toMatchObject({ needed: 3, openDays: 3, verdict: "at_risk" });
    expect(computePilotGate(pilot(), posts(0, 1, 2), d(4)).weeks[0]).toMatchObject({ needed: 2, openDays: 3, verdict: "on_track" });
  });

  it("does not count today as open once the supervisor has posted today", () => {
    expect(computePilotGate(pilot(), posts(0, 1, 2, 3), d(3)).weeks[0].openDays).toBe(3);
    expect(computePilotGate(pilot(), posts(0, 1, 2), d(3)).weeks[0].openDays).toBe(4);
  });

  it("needs every week to reach 5: a strong week does not cover a weak one", () => {
    const cs = posts(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 15, 16, 17, 18); // week 2 has 4
    const g = computePilotGate(pilot(), cs, d(21));
    expect(g.weeks.map((x) => x.verdict)).toEqual(["pass", "fail", "pass"]);
    expect(g.posting.verdict).toBe("fail");
  });

  it("passes posting when all three weeks reach 5", () => {
    const cs = posts(0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18);
    expect(computePilotGate(pilot(), cs, d(21)).posting.verdict).toBe("pass");
  });
});

describe("chasing messages", () => {
  it("needs data without a baseline, with a zero baseline, or with nothing logged", () => {
    expect(computePilotGate(pilot({ baselineChasesPerWeek: null, chaseLog: logEvery(0, 2, 1) }), [], d(2)).chasing.verdict).toBe("needs_data");
    expect(computePilotGate(pilot({ baselineChasesPerWeek: 0, chaseLog: logEvery(0, 2, 0) }), [], d(2)).chasing.verdict).toBe("needs_data");
    expect(computePilotGate(pilot(), [], d(2)).chasing).toMatchObject({ verdict: "needs_data", perWeek: null, unloggedDays: [d(0), d(1), d(2)] });
  });

  it("averages only over logged days: a missing day is unknown, not zero", () => {
    const g = computePilotGate(pilot({ chaseLog: [{ date: d(0), count: 2 }, { date: d(2), count: 0 }] }), [], d(3));
    expect(g.chasing).toMatchObject({ total: 2, daysLogged: 2, daysElapsed: 4, perWeek: 7, unloggedDays: [d(1), d(3)] });
    expect(g.chasing.reduction).toBeCloseTo(0.3);
    expect(g.chasing.verdict).toBe("at_risk");
  });

  it("keeps the last entry for a day (editing a count replaces it)", () => {
    const g = computePilotGate(pilot({ chaseLog: [{ date: d(0), count: 5 }, { date: d(0), count: 1 }] }), [], d(0));
    expect(g.chasing.total).toBe(1);
  });

  it("is on track at exactly half during the pilot, and passes or fails only after it ends", () => {
    const half = logEvery(0, 20, 1); // 7 a week vs baseline 14
    expect(computePilotGate(pilot({ baselineChasesPerWeek: 14, chaseLog: half }), [], d(10)).chasing.verdict).toBe("on_track");
    expect(computePilotGate(pilot({ baselineChasesPerWeek: 14, chaseLog: half }), [], d(21)).chasing.verdict).toBe("pass");
    expect(computePilotGate(pilot({ chaseLog: logEvery(0, 20, 1) }), [], d(21)).chasing).toMatchObject({ verdict: "fail" });
  });

  it("ignores log entries outside the pilot and in the future", () => {
    const g = computePilotGate(pilot({ chaseLog: [{ date: d(-1), count: 9 }, { date: d(0), count: 1 }, { date: d(5), count: 9 }] }), [], d(1));
    expect(g.chasing.total).toBe(1);
    expect(g.weeks[0].chases).toBe(1);
  });
});

describe("overall gate", () => {
  const goodPosts = posts(0, 1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18);
  it("passes only when both halves pass after the pilot ends", () => {
    expect(computePilotGate(pilot({ baselineChasesPerWeek: 14, chaseLog: logEvery(0, 20, 1) }), goodPosts, d(21)).overall).toBe("pass");
    expect(computePilotGate(pilot({ baselineChasesPerWeek: 14, chaseLog: logEvery(0, 20, 1) }), goodPosts, d(20)).overall).toBe("on_track");
  });
  it("fails if either half fails", () => {
    expect(computePilotGate(pilot({ chaseLog: logEvery(0, 20, 2) }), goodPosts, d(21)).overall).toBe("fail");
    expect(computePilotGate(pilot({ chaseLog: logEvery(0, 20, 0) }), posts(0), d(21)).overall).toBe("fail");
  });
});
