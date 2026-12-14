import { Loader2, PackageOpen, RefreshCw, Search } from "lucide-react";
import { initials } from "../lib/format";

export function Spinner({ size = 18, className = "" }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />;
}

export function LoadingBlock({ label = "Loading…", className = "" }) {
  return (
    <div className={`flex min-h-[220px] flex-col items-center justify-center gap-3 text-ink-400 ${className}`}>
      <Spinner size={22} />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorBlock({ error, onRetry }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="max-w-md text-sm text-ink-500">{error?.message || "Something went wrong."}</p>
      {onRetry && (
        <button className="btn-outline" onClick={onRetry}>
          <RefreshCw size={15} /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action, icon: Icon = PackageOpen }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-100 text-ink-400">
        <Icon size={22} />
      </div>
      <div>
        <p className="font-display text-base font-semibold text-ink-900">{title}</p>
        {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-copper-600">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[26px] font-semibold tracking-tight text-ink-950 sm:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[12px] text-ink-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = "brand", delta }) {
  const tones = {
    brand: "text-brand-600",
    dark: "text-ink-600",
    amber: "text-copper-500",
    rose: "text-rose-500",
    blue: "text-brand-500",
    violet: "text-copper-500",
  };
  return (
    <div className="card relative overflow-hidden p-4">
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-copper-300/80 via-ink-200 to-transparent" />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-400">{label}</p>
        {Icon && <Icon size={15} className={tones[tone] || tones.brand} />}
      </div>
      <p className="stat-value mt-3">{value}</p>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        {hint && <p className="text-[11px] text-ink-400">{hint}</p>}
        {delta && <span className="text-[11px] font-semibold text-brand-700">{delta}</span>}
      </div>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", className = "", autoFocus }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="input pl-10"
      />
    </div>
  );
}

const AVATAR_TONES = [
  "bg-brand-100 text-brand-800",
  "bg-sky-100 text-sky-800",
  "bg-amber-100 text-amber-800",
  "bg-violet-100 text-violet-800",
  "bg-rose-100 text-rose-800",
  "bg-teal-100 text-teal-800",
];

export function Avatar({ name = "", size = "md", className = "" }) {
  const hash = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  const tone = AVATAR_TONES[hash % AVATAR_TONES.length];
  const sizes = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-xs",
    lg: "h-12 w-12 text-sm",
  };
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${tone} ${sizes[size]} ${className}`}
      title={name}
    >
      {initials(name) || "?"}
    </div>
  );
}

export function Field({ label, children, hint, className = "" }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-400">{hint}</span>}
    </label>
  );
}
