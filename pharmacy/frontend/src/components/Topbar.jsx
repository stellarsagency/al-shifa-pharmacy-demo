import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, CalendarDays, LogOut, Menu, Plus } from "lucide-react";
import { useAuth } from "../auth/AuthContext";

const TITLES = [
  ["/sales/new", "Point of Sale"],
  ["/sales", "Invoices"],
  ["/purchases/new", "New Purchase"],
  ["/purchases", "Purchases"],
  ["/products", "Medicines"],
  ["/inventory", "Stock & Batches"],
  ["/customers", "Customers"],
  ["/vendors", "Vendors"],
  ["/technicians", "Technicians"],
  ["/staff", "Staff"],
  ["/reports", "Reports"],
  ["/settings", "Settings"],
  ["/", "Dashboard"],
];

export default function Topbar({ onMenu }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const title = TITLES.find(([path]) => pathname === path || (path !== "/" && pathname.startsWith(path)))?.[1] || "Dashboard";
  const today = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink-200/80 bg-ink-50/90 backdrop-blur-md">
      <div className="mx-auto flex h-[64px] max-w-[1500px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          onClick={onMenu}
          className="btn-ghost -ml-2 px-2 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0">
          <p className="hidden text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-400 sm:block">
            Al-Shifa Pharmacy
          </p>
          <h2 className="truncate font-display text-[18px] font-semibold text-ink-950">{title}</h2>
        </div>

        <span className="rounded-full border border-copper-200/70 bg-copper-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-copper-700">
          Demo
        </span>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-1.5 text-[11px] font-medium text-ink-500 md:flex">
            <CalendarDays size={13} className="text-ink-400" />
            {today}
          </div>
          <Link to="/sales/new" className="btn-primary px-3 py-2 text-[12px]">
            <Plus size={13} />
            New Sale
          </Link>
          <Link
            to="/inventory?tab=near"
            className="relative flex h-8 w-8 items-center justify-center rounded-md border border-ink-200 bg-white text-ink-500 transition hover:bg-ink-100 hover:text-ink-800"
            aria-label="Near-expiry alerts"
          >
            <Bell size={15} />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-copper-500" />
          </Link>
          <div className="ml-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-brand-900 text-[10px] font-semibold text-ink-50 ring-2 ring-copper-200/60" title={user?.name}>
            {user?.initials || "SU"}
          </div>
          <button
            onClick={handleLogout}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-ink-200 bg-white text-ink-500 transition hover:bg-ink-100 hover:text-rose-600"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
