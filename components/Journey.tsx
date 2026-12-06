import type { ClientStep } from "@/lib/clientView";

const LABEL = { done: "Done", working: "In progress", blocked: "On hold", upcoming: "Coming up" } as const;

/** The project as a vertical journey: what is finished, what is happening, what comes next. Dates come from the view (schedule.ts). */
export function Journey({ steps }: { steps: ClientStep[] }) {
  return (
    <ol className="journey" data-testid="journey">
      {steps.map((s) => (
        <li key={s.id} className={`jstep ${s.state}`} data-testid="journey-step">
          <span className="jdot" aria-hidden="true">{s.state === "done" ? "✓" : s.state === "blocked" ? "!" : ""}</span>
          <div className="jbody">
            <div className="jhead">
              <span className="jname">{s.name}</span>
              <span className={`jtag ${s.state}`}>{LABEL[s.state]}{s.state === "working" || s.state === "blocked" ? ` · ${s.percent}%` : ""}</span>
            </div>
            {(s.state === "working" || s.state === "blocked") && (
              <div className={`jbar ${s.state}`} role="progressbar" aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.name} progress`}><i style={{ width: `${s.percent}%` }} /></div>
            )}
            {s.state === "blocked" && <p className="jreason" data-testid="on-hold">On hold: {s.reason}</p>}
            <p className="jnote">{s.note}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
