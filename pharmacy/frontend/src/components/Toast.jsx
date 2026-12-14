import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

const TONES = {
  success: {
    icon: CheckCircle2,
    ring: "border-brand-200",
    iconColor: "text-brand-600",
    bar: "bg-brand-500",
  },
  error: {
    icon: AlertTriangle,
    ring: "border-rose-200",
    iconColor: "text-rose-600",
    bar: "bg-rose-500",
  },
  info: {
    icon: Info,
    ring: "border-sky-200",
    iconColor: "text-sky-600",
    bar: "bg-sky-500",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const remove = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (message, tone = "success") => {
      counter.current += 1;
      const id = counter.current;
      setToasts((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => remove(id), 4200);
    },
    [remove]
  );

  const value = useMemo(
    () => ({
      push,
      success: (message) => push(message, "success"),
      error: (message) => push(message, "error"),
      info: (message) => push(message, "info"),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[120] flex w-[min(92vw,380px)] flex-col gap-2.5">
        {toasts.map((toast) => {
          const tone = TONES[toast.tone] || TONES.success;
          const Icon = tone.icon;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex animate-slide-in items-start gap-3 overflow-hidden rounded-2xl border bg-white p-3.5 shadow-lift ${tone.ring}`}
            >
              <div className={`mt-0.5 ${tone.iconColor}`}>
                <Icon size={18} />
              </div>
              <p className="flex-1 text-sm font-medium leading-5 text-ink-800">{toast.message}</p>
              <button
                onClick={() => remove(toast.id)}
                className="rounded-md p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
