"use client";

import { useState } from "react";
import type { FeedPost, FinishedHome } from "@/lib/feed";
import { FinishedHomes } from "./FinishedHomes";
import { InspirationFeed } from "./InspirationFeed";

const typeOf = (label: string) => label.split(" · ")[0];

/** Finished homes + work in progress from other clients (consented, anonymised), filterable by home type. */
export function HomesLikeYours({ finished, feed, token, interested, ownType }: { finished: FinishedHome[]; feed: FeedPost[]; token: string; interested: string[]; ownType: string }) {
  const types = [...new Set([...finished, ...feed].map((x) => typeOf(x.label)))];
  types.sort((a, b) => (a === ownType ? -1 : b === ownType ? 1 : a.localeCompare(b)));
  const [type, setType] = useState("all");
  const f = type === "all" ? finished : finished.filter((h) => typeOf(h.label) === type);
  const p = type === "all" ? feed : feed.filter((x) => typeOf(x.label) === type);
  return (
    <>
      {types.length > 1 && (
        <div className="cp-chips" role="group" aria-label="Filter homes by type">
          <button type="button" className="cp-chip" aria-pressed={type === "all"} onClick={() => setType("all")}>All homes</button>
          {types.map((t) => <button key={t} type="button" className="cp-chip" aria-pressed={type === t} onClick={() => setType(t)} data-testid="home-type-chip">{t === ownType ? `${t} · like yours` : t}</button>)}
        </div>
      )}
      {f.length > 0 && (
        <div data-testid="finished-homes">
          <h3 className="cp-sub">Finished homes</h3>
          <FinishedHomes key={`f-${type}`} homes={f} token={token} interested={interested} />
        </div>
      )}
      {p.length > 0 && (
        <div data-testid="in-progress-feed">
          <h3 className="cp-sub">Being built right now</h3>
          <InspirationFeed key={`p-${type}`} posts={p} token={token} interested={interested} />
        </div>
      )}
    </>
  );
}
