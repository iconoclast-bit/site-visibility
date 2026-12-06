/** Overall progress as a ring. Plain SVG stroke-dasharray, so it renders in old Android WebViews. */
export function ProgressRing({ percent, size = 116 }: { percent: number; size?: number }) {
  const p = Math.max(0, Math.min(100, percent));
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }} role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label="Overall progress">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.16)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--cp-brass-light)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="ring-label">
        <span className="ring-pct" data-testid="hero-percent">{p}%</span>
        <span className="ring-sub">complete</span>
      </div>
    </div>
  );
}
