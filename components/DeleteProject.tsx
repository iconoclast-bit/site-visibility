"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText, sendJson } from "@/lib/clientApi";

/**
 * Owner-only "danger zone". Two steps: open the panel, then type the project name.
 * The server checks the name again, so the confirmation is not just a UI nicety.
 */
export function DeleteProject({ token, projectId, projectName, counts }: { token: string; projectId: string; projectName: string; counts: { checkins: number; photos: number; published: number } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = typed.trim().toLowerCase() === projectName.trim().toLowerCase();

  async function del(e: React.FormEvent) {
    e.preventDefault();
    if (!matches) return;
    setBusy(true); setError("");
    const r = await sendJson(`/api/projects/${encodeURIComponent(projectId)}`, "DELETE", { token, confirm: typed });
    if (!r.ok) { setBusy(false); return setError(errorText(r.data)); }
    router.replace(`/a/${token}?deleted=${encodeURIComponent(projectName)}`);
    router.refresh();
  }

  return (
    <section className="card" aria-labelledby="del-h" data-testid="delete-project">
      <h2 id="del-h">Delete project</h2>
      {!open ? (
        <>
          <p className="muted small">Removes this project for good. Use it for test or cancelled projects.</p>
          <button type="button" className="btn small" onClick={() => setOpen(true)} data-testid="delete-open">Delete this project…</button>
        </>
      ) : (
        <form onSubmit={del} className="stack-sm">
          <div className="banner bad" role="note">
            <strong>This cannot be undone.</strong> It deletes {counts.checkins} site {counts.checkins === 1 ? "update" : "updates"} ({counts.published} published) and {counts.photos} {counts.photos === 1 ? "photo" : "photos"}. The client&apos;s link stops working at once, and the supervisor no longer sees this site. The supervisor themselves is kept.
          </div>
          <label className="field-label" htmlFor="del-name">Type <strong>{projectName}</strong> to confirm</label>
          <input id="del-name" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} data-testid="delete-confirm" />
          <div className="row">
            <button type="submit" className="btn danger small" disabled={!matches || busy} data-testid="delete-submit">{busy ? "Deleting…" : "Delete forever"}</button>
            <button type="button" className="btn small" onClick={() => { setOpen(false); setTyped(""); setError(""); }} disabled={busy}>Cancel</button>
          </div>
          {error && <p className="err" role="alert">{error}</p>}
        </form>
      )}
    </section>
  );
}
