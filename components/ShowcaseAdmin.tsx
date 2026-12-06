"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText, sendJson } from "@/lib/clientApi";
import { preparePhoto } from "@/lib/imageCompress";
import type { OfferKind } from "@/lib/types";

export interface AdminOffer { id: string; kind: OfferKind; kindLabel: string; title: string; blurb: string; price: string; photoUrl: string | null; active: boolean; leads: number }
export interface AdminTestimonial { id: string; project: string; quote: string; consent: boolean }
export interface ConsentProject { id: string; name: string }

const KINDS: { v: OfferKind; label: string }[] = [
  { v: "furniture", label: "Furniture" },
  { v: "decor", label: "Decor" },
  { v: "service", label: "Service" },
  { v: "amc", label: "AMC plan" },
];

/** Owner: add, hide and remove studio collection items (with a photo). */
export function OffersAdmin({ token, offers }: { token: string; offers: AdminOffer[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<OfferKind>("furniture");
  const [title, setTitle] = useState("");
  const [blurb, setBlurb] = useState("");
  const [price, setPrice] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const form = new FormData();
      form.set("token", token); form.set("kind", kind); form.set("title", title); form.set("blurb", blurb); form.set("price", price);
      if (file) {
        const prepared = await preparePhoto(file).catch(() => null);
        if (!prepared) { setBusy(false); return setError("Could not read that photo. Try a JPEG or PNG."); }
        form.set("photo", prepared.blob, "offer.jpg");
      }
      const res = await fetch("/api/studio/offers", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) { setBusy(false); return setError(errorText(data)); }
      setTitle(""); setBlurb(""); setPrice(""); setFile(null);
      const input = document.getElementById("offer-photo") as HTMLInputElement | null;
      if (input) input.value = "";
      router.refresh();
    } catch {
      setError("No connection. Check your network and try again.");
    }
    setBusy(false);
  }

  async function toggle(id: string, active: boolean) {
    setBusy(true); setError("");
    const r = await sendJson(`/api/studio/offers/${encodeURIComponent(id)}`, "PATCH", { token, active });
    setBusy(false);
    if (!r.ok) return setError(errorText(r.data));
    router.refresh();
  }
  async function remove(id: string) {
    if (confirming !== id) return setConfirming(id);
    setBusy(true); setError("");
    const r = await sendJson(`/api/studio/offers/${encodeURIComponent(id)}`, "DELETE", { token });
    setBusy(false); setConfirming(null);
    if (!r.ok) return setError(errorText(r.data));
    router.refresh();
  }

  return (
    <section className="card" aria-labelledby="offers-h" data-testid="offers-admin">
      <h2 id="offers-h">Studio collection</h2>
      <p className="muted small">Furniture, decor, services and AMC plans every client sees on their page. Each item gets an &ldquo;I&apos;m interested&rdquo; button; taps arrive in Leads. Prices are shown exactly as you type them.</p>
      {offers.length === 0 && <p className="muted small" data-testid="no-offers">No items yet.</p>}
      {offers.map((o) => (
        <div className="interest" key={o.id} data-testid="offer-row" style={{ flexWrap: "wrap" }}>
          {o.photoUrl ? <img src={o.photoUrl} alt={o.title} /> : <span className="thumb" style={{ width: 64, height: 64, marginRight: 12 }} />}
          <div className="grow small">
            <div><span className="strong">{o.title}</span> <span className="badge idle">{o.kindLabel}</span> {!o.active && <span className="badge warn">Hidden</span>}</div>
            {o.price && <div>{o.price}</div>}
            <div className="muted">{o.leads === 1 ? "1 lead" : `${o.leads} leads`}</div>
          </div>
          <div className="row" style={{ width: "100%", marginTop: 4 }}>
            <button type="button" className="btn small" disabled={busy} onClick={() => toggle(o.id, !o.active)} data-testid="offer-toggle">{o.active ? "Hide" : "Show"}</button>
            <button type="button" className="btn small" disabled={busy} onClick={() => remove(o.id)} data-testid="offer-remove">{confirming === o.id ? "Tap again to remove" : "Remove"}</button>
          </div>
        </div>
      ))}

      <form onSubmit={add} className="feedpick" data-testid="offer-form">
        <h3 style={{ marginTop: 0 }}>Add an item</h3>
        <label className="field-label" htmlFor="offer-kind">Type</label>
        <select id="offer-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as OfferKind)} data-testid="offer-kind">
          {KINDS.map((k) => <option key={k.v} value={k.v}>{k.label}</option>)}
        </select>
        <label className="field-label" htmlFor="offer-title">Title</label>
        <input id="offer-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="Walnut dining set" data-testid="offer-title" />
        <label className="field-label" htmlFor="offer-blurb">Short description (optional)</label>
        <textarea id="offer-blurb" className="textarea" value={blurb} onChange={(e) => setBlurb(e.target.value)} maxLength={240} placeholder="Six-seater in solid walnut, made to measure." data-testid="offer-blurb" />
        <label className="field-label" htmlFor="offer-price">Price (optional, shown as typed)</label>
        <input id="offer-price" className="input" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={40} placeholder="From ₹45,000" data-testid="offer-price" />
        <label className="field-label" htmlFor="offer-photo">Photo (optional)</label>
        <input id="offer-photo" type="file" style={{ maxWidth: "100%" }} accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} data-testid="offer-photo" />
        {error && <p className="err" role="alert">{error}</p>}
        <button type="submit" className="btn primary block" style={{ marginTop: 12 }} disabled={busy || title.trim().length < 2} data-testid="offer-add">{busy ? "Saving…" : "Add to collection"}</button>
      </form>
    </section>
  );
}

/** Owner: client quotes. Only projects with showcase consent can be picked; clients see the home label, never the name. */
export function TestimonialsAdmin({ token, testimonials, projects }: { token: string; testimonials: AdminTestimonial[]; projects: ConsentProject[] }) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const r = await sendJson("/api/studio/testimonials", "POST", { token, projectId, quote });
    setBusy(false);
    if (!r.ok) return setError(errorText(r.data));
    setQuote("");
    router.refresh();
  }
  async function remove(id: string) {
    setBusy(true); setError("");
    const r = await sendJson(`/api/studio/testimonials/${encodeURIComponent(id)}`, "DELETE", { token });
    setBusy(false);
    if (!r.ok) return setError(errorText(r.data));
    router.refresh();
  }

  return (
    <section className="card" aria-labelledby="tm-h" data-testid="testimonials-admin">
      <h2 id="tm-h">Client quotes</h2>
      <p className="muted small">What happy clients said, in their words. Clients see only the home type and style (&ldquo;3BHK · Modern minimal&rdquo;), never a name. A quote disappears as soon as that project&apos;s showcase consent is turned off.</p>
      {testimonials.length === 0 && <p className="muted small">No quotes yet.</p>}
      {testimonials.map((t) => (
        <div className="interest" key={t.id} data-testid="testimonial-row">
          <div className="grow small">
            <div className="pre">&ldquo;{t.quote}&rdquo;</div>
            <div className="muted">{t.project}{!t.consent && " · hidden: showcase consent is off"}</div>
          </div>
          <button type="button" className="btn small" disabled={busy} onClick={() => remove(t.id)}>Remove</button>
        </div>
      ))}
      {projects.length === 0 ? (
        <p className="banner warn small" style={{ marginTop: 12 }}>To add a quote, first turn on showcase consent for that client&apos;s project (project page → Showcase).</p>
      ) : (
        <form onSubmit={add} className="feedpick" data-testid="testimonial-form">
          <label className="field-label" htmlFor="tm-project">From which client (consented projects only)</label>
          <select id="tm-project" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)} data-testid="testimonial-project">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <label className="field-label" htmlFor="tm-quote">Quote</label>
          <textarea id="tm-quote" className="textarea" value={quote} onChange={(e) => setQuote(e.target.value)} maxLength={400} data-testid="testimonial-quote" />
          {error && <p className="err" role="alert">{error}</p>}
          <button type="submit" className="btn primary block" style={{ marginTop: 12 }} disabled={busy || quote.trim().length < 10} data-testid="testimonial-add">Add quote</button>
        </form>
      )}
    </section>
  );
}
