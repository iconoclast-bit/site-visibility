"use client";

import { useState } from "react";
import type { ClientOffer } from "@/lib/showcase";

/** "I'm interested" on a studio item: records a lead for the owner, then offers WhatsApp for a faster answer. */
export function OfferButton({ token, offer, initiallySent }: { token: string; offer: ClientOffer; initiallySent: boolean }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(initiallySent ? "sent" : "idle");
  async function send() {
    setState("sending");
    try {
      const res = await fetch("/api/interests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, offerId: offer.id }) });
      setState(res.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }
  if (state === "sent") {
    return (
      <div className="offer-sent" role="status" data-testid="offer-sent">
        <span>✓ The studio will share details with you.</span>
        <a href={offer.askHref} target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>
      </div>
    );
  }
  return (
    <>
      <button type="button" className="btn block offer-btn" onClick={send} disabled={state === "sending"} data-testid="offer-interest">
        {state === "sending" ? "Sending…" : "I'm interested"}
      </button>
      {state === "error" && <p className="err" role="alert">Could not send. Please check your connection and try again.</p>}
    </>
  );
}

export function OfferCard({ token, offer, sent }: { token: string; offer: ClientOffer; sent: boolean }) {
  return (
    <article className="offer" data-testid="offer">
      <div className="offer-img">
        {offer.photoUrl ? <img src={offer.photoUrl} alt={offer.title} loading="lazy" decoding="async" /> : <span className="offer-ph" aria-hidden="true">{offer.title.slice(0, 1)}</span>}
      </div>
      <div className="offer-body">
        <span className="offer-kind">{offer.kindLabel}</span>
        <h3 className="offer-title">{offer.title}</h3>
        {offer.blurb && <p className="offer-blurb">{offer.blurb}</p>}
        {offer.price && <p className="offer-price" data-testid="offer-price">{offer.price}</p>}
        <OfferButton token={token} offer={offer} initiallySent={sent} />
      </div>
    </article>
  );
}

/** The studio collection with category chips. Order is the owner's (newest last). */
export function StudioCollection({ token, offers, interested }: { token: string; offers: ClientOffer[]; interested: string[] }) {
  const [kind, setKind] = useState<string>("all");
  const kinds: { id: string; label: string }[] = [];
  for (const o of offers) if (!kinds.some((k) => k.id === o.kind)) kinds.push({ id: o.kind, label: o.kindLabel });
  const list = kind === "all" ? offers : offers.filter((o) => o.kind === kind);
  return (
    <>
      {kinds.length > 1 && (
        <div className="cp-chips" role="group" aria-label="Filter the collection">
          <button type="button" className="cp-chip" aria-pressed={kind === "all"} onClick={() => setKind("all")}>All</button>
          {kinds.map((k) => <button key={k.id} type="button" className="cp-chip" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
        </div>
      )}
      <div className="offers">
        {list.map((o) => <OfferCard key={o.id} token={token} offer={o} sent={interested.includes(o.id)} />)}
      </div>
    </>
  );
}
