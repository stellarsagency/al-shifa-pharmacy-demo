const TONES = {
  green: "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200/70",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70",
  red: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70",
  slate: "bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200/70",
  blue: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/70",
  purple: "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200/70",
  gold: "bg-yellow-50 text-yellow-700 ring-1 ring-inset ring-yellow-200/70",
};

export default function Badge({ children, tone = "slate", className = "" }) {
  return (
    <span className={`badge ${TONES[tone] || TONES.slate} ${className}`}>
      {children}
    </span>
  );
}
