import { describe, expect, it } from "vitest";
import { validateOffer, validateTestimonial } from "@/lib/adminValidation";
import { buildClientView } from "@/lib/clientView";
import { buildStudioShowcase, offerInterestKey } from "@/lib/showcase";
import { buildDemo, DEMO_TOKENS } from "@/lib/seed";
import type { Project } from "@/lib/types";

const today = "2026-06-15";
const fresh = () => buildDemo(today, new Date("2026-06-15T07:00:00Z")).db;
const proj = (db: ReturnType<typeof fresh>, slug: string) => db.projects.find((p) => p.slug === slug)!;
const show = (db: ReturnType<typeof fresh>, slug: string, interests = db.interests) =>
  buildStudioShowcase({ viewer: proj(db, slug), studio: db.studio, projects: db.projects, checkins: db.checkins, interests });

describe("studio showcase on the client page", () => {
  it("splits active offers into the collection and AMC plans, with photo URLs on the viewer's own token", () => {
    const db = fresh();
    const s = show(db, "mehta");
    expect(s.collection.map((o) => o.kind)).not.toContain("amc");
    expect(s.amcPlans.length).toBeGreaterThan(0);
    for (const o of [...s.collection, ...s.amcPlans]) expect(o.photoUrl).toContain(`t=${DEMO_TOKENS.client("mehta")}`);
  });
  it("hides inactive offers", () => {
    const db = fresh();
    db.studio.offers![0].active = false;
    expect(show(db, "mehta").collection.map((o) => o.id)).not.toContain(db.studio.offers![0].id);
  });
  it("shows testimonials only from consented projects, never the viewer's own, and without names", () => {
    const db = fresh();
    const s = show(db, "mehta");
    expect(s.testimonials.length).toBe(2);
    const text = JSON.stringify(s);
    for (const name of ["Kapoor", "Verma", "Neha", "Anita", "p-kapoor", "p-verma"]) expect(text).not.toContain(name);
    expect(s.testimonials.map((t) => t.label)).toContain("3BHK · Classic warm");
    expect(show(db, "kapoor").testimonials.map((t) => t.label)).not.toContain("3BHK · Classic warm");
    proj(db, "verma").showcase = false; // consent withdrawn: gone at once
    expect(show(db, "mehta").testimonials.map((t) => t.label)).not.toContain("2BHK · Modern minimal");
  });
  it("community numbers are plain counts", () => {
    const s = show(fresh(), "mehta").community;
    expect(s.homesDelivered).toBe(1);
    expect(s.homesInProgress).toBe(3);
    expect(s.homesWithAmc).toBeGreaterThanOrEqual(1);
  });
  it("remembers which items this client already asked about (their own only)", () => {
    const db = fresh();
    const o = db.studio.offers![0];
    const interests = [
      { id: "i1", projectId: "p-mehta", showcaseId: offerInterestKey(o.id), createdAt: "x" },
      { id: "i2", projectId: "p-sharma", showcaseId: offerInterestKey(db.studio.offers![1].id), createdAt: "x" },
    ];
    expect(show(db, "mehta", interests).interestedOffers).toEqual([o.id]);
  });
  it("the client view never carries the owner token or the project ids behind testimonials", () => {
    const db = fresh();
    const v = buildClientView({ project: proj(db, "mehta"), studioName: db.studio.name, studio: db.studio, projects: db.projects, checkins: db.checkins, interests: [], today });
    const text = JSON.stringify(v);
    expect(text).not.toContain(DEMO_TOKENS.owner);
    expect(text).not.toContain("p-kapoor");
  });
});

describe("owner validation for offers and testimonials", () => {
  it("accepts a valid offer and rejects a bad kind or missing title", () => {
    expect(validateOffer({ kind: "furniture", title: "Oak bench", blurb: "", price: "From ₹9,000" })).toEqual({ ok: true, value: { kind: "furniture", title: "Oak bench", blurb: "", price: "From ₹9,000" } });
    expect(validateOffer({ kind: "car", title: "X" }).ok).toBe(false);
  });
  it("refuses a testimonial from a project without showcase consent", () => {
    const projects = [{ id: "a", showcase: true }, { id: "b", showcase: false }] as Pick<Project, "id" | "showcase">[];
    expect(validateTestimonial({ projectId: "a", quote: "Lovely work, on time." }, projects).ok).toBe(true);
    const r = validateTestimonial({ projectId: "b", quote: "Lovely work, on time." }, projects);
    expect(r.ok).toBe(false);
  });
});
