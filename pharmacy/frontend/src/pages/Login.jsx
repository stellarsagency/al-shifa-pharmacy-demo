import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

const DEMO_ACCOUNTS = [
  { label: "Owner", username: "owner", password: "owner123", role: "Owner / Pharmacist" },
  { label: "Cashier", username: "cashier", password: "cashier123", role: "Counter cashier" },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      const destination = location.state?.from?.pathname || "/";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(account) {
    setUsername(account.username);
    setPassword(account.password);
    setError("");
  }

  return (
    <div className="min-h-screen bg-ink-50 lg:grid lg:grid-cols-[1.08fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand-950 text-ink-50 lg:flex lg:flex-col">
        <img
          src="/static/pharmacy-img/pharmacist.jpg"
          alt="Pharmacist at Al-Shifa Pharmacy"
          className="absolute inset-0 h-full w-full object-cover object-[58%_30%] opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-950 via-brand-950/92 to-brand-950/45" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-12">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-ink-50 text-brand-950">
              <span className="font-display text-[21px] font-semibold leading-none">A</span>
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-copper-400" />
            </div>
            <div>
              <p className="font-display text-[20px] font-semibold leading-tight">Al-Shifa</p>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-copper-300/80">
                Pharmacy
              </p>
            </div>
          </div>

          <div className="max-w-lg">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-copper-300">
              Al-Shifa Pharmacy · Lahore
            </p>
            <h1 className="mt-4 font-display text-[42px] font-semibold leading-[1.04] tracking-tight xl:text-[50px]">
              Care behind every counter.
            </h1>
            <p className="mt-4 max-w-md text-[13px] leading-6 text-white/60">
              Inventory, billing, customer khata and daily reports for a busy pharmacy — designed to keep
              the queue moving.
            </p>
            <div className="mt-9 grid grid-cols-2 gap-x-8 gap-y-4 border-t border-white/15 pt-6 text-[11px] text-white/55">
              <span>Batch and expiry tracking</span>
              <span>Retail & technician rates</span>
              <span>Customer and vendor ledgers</span>
              <span>Sales and profit reports</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] text-white/35">
            <span>Gulberg III, Lahore · Main branch</span>
            <span>Est. 2009</span>
          </div>
        </div>
      </div>

      <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[400px]"
        >
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-brand-900 text-ink-50">
                <span className="font-display text-[21px] font-semibold leading-none">A</span>
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-copper-400" />
              </div>
              <div>
                <p className="font-display text-[20px] font-semibold text-ink-950">Al-Shifa</p>
                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-copper-600">
                  Pharmacy
                </p>
              </div>
            </div>
          </div>

          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-copper-600">
            Store access
          </p>
          <h2 className="mt-2 font-display text-[32px] font-semibold tracking-tight text-ink-950">
            Welcome back
          </h2>
          <p className="mt-1 text-[12px] text-ink-500">Sign in to open the counter workspace.</p>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
            <label className="block">
              <span className="label">Username</span>
              <div className="relative">
                <UserRound
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
                />
                <input
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="input bg-white pl-9"
                  placeholder="owner"
                />
              </div>
            </label>

            <label className="block">
              <span className="label">Password</span>
              <div className="relative">
                <LockKeyhole
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="input bg-white pl-9 pr-10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:bg-ink-100"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="mt-7 border-t border-ink-200 pt-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">
              Demo accounts
            </p>
            <div className="mt-2.5 space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.username}
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="group flex w-full items-center gap-3 rounded-lg border border-ink-200 bg-white px-3 py-2.5 text-left transition hover:border-copper-300 hover:bg-copper-50/40"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-100 font-display text-[13px] font-semibold text-ink-700">
                    {account.label[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-ink-800">{account.label}</p>
                    <p className="text-[10px] text-ink-400">
                      {account.username} / {account.password}
                    </p>
                  </div>
                  <ArrowRight
                    size={14}
                    className="text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-copper-600"
                  />
                </button>
              ))}
            </div>
            <p className="mt-3 text-[10px] text-ink-400">Click an account to fill the form.</p>
          </div>

          <p className="mt-8 text-center text-[10px] uppercase tracking-[0.12em] text-ink-400">
            Al-Shifa Pharmacy · Management system v1.0
          </p>
        </motion.div>
      </div>
    </div>
  );
}
