"use client";

import { useState } from "react";
import type { ClientPhoto } from "@/lib/clientView";
import { PhotoGrid } from "./PhotoGrid";

const PAGE = 12;

/** Every approved site photo in one place, filterable by stage. Photos come only from approved updates (buildClientView). */
export function PhotoGallery({ photos }: { photos: ClientPhoto[] }) {
  const [stage, setStage] = useState<string>("all");
  const [shown, setShown] = useState(PAGE);
  const stages: { id: string; name: string; n: number }[] = [];
  for (const p of photos) {
    const s = stages.find((x) => x.id === p.stageId);
    if (s) s.n++;
    else stages.push({ id: p.stageId, name: p.stageName, n: 1 });
  }
  const list = stage === "all" ? photos : photos.filter((p) => p.stageId === stage);
  const pick = (id: string) => { setStage(id); setShown(PAGE); };
  return (
    <div data-testid="gallery">
      {stages.length > 1 && (
        <div className="cp-chips" role="group" aria-label="Filter photos by stage">
          <button type="button" className="cp-chip" aria-pressed={stage === "all"} onClick={() => pick("all")}>All · {photos.length}</button>
          {stages.map((s) => (
            <button key={s.id} type="button" className="cp-chip" aria-pressed={stage === s.id} onClick={() => pick(s.id)} data-testid="gallery-chip">{s.name} · {s.n}</button>
          ))}
        </div>
      )}
      <PhotoGrid photos={list.slice(0, shown).map((p) => ({ url: p.url, alt: `${p.stageName}, ${p.dateLabel}` }))} />
      {shown < list.length && (
        <button type="button" className="btn block" style={{ marginTop: 12 }} onClick={() => setShown((n) => n + PAGE)}>Show more photos ({list.length - shown} more)</button>
      )}
    </div>
  );
}
