import { NavLink, useNavigate } from "react-router-dom";
import {
  BadgeCheck,
  BarChart3,
  Boxes,
  Building2,
  LayoutDashboard,
  LogOut,
  Pill,
  Plus,
  ReceiptText,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";

const GROUPS = [
  {
    label: "Main",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/sales/new", label: "New Sale", icon: ShoppingCart, accent: true },
      { to: "/sales", label: "Invoices", icon: ReceiptText, end: true },
    ],
  },
  {
    label: "Stock",
    items: [
      { to: "/products", label: "Medicines", icon: Pill },
      { to: "/inventory", label: "Stock & Batches", icon: Boxes },
      { to: "/purchases", label: "Purchases", icon: Truck },
    ],
  },
  {
    label: "Contacts",
    items: [
      { to: "/customers", label: "Customers", icon: Users },
      { to: "/vendors", label: "Vendors", icon: Building2 },
      { to: "/technicians", label: "Technicians", icon: Wrench },
      { to: "/staff", label: "Staff", icon: BadgeCheck },
    ],
  },
  {
    label: "Reports",
    items: [
      { to: "/reports", label: "Reports", icon: BarChart3 },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

function LogoMark() {
  return (
    <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-ink-50 text-brand-950">
      <span className="font-display text-[21px] font-semibold leading-none">A</span>
      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-copper-400" />
    </div>
  );
}

function NavItem({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `nav-item ${isActive ? "nav-item-active" : ""} ${item.accent ? "!text-copper-200" : ""}`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={16} strokeWidth={isActive ? 2.1 : 1.8} className={item.accent ? "text-copper-300" : ""} />
          <span className="flex-1">{item.label}</span>
          {item.accent && (
            <span className="flex h-[18px] w-[18px] items-center justify-center rounded bg-white/10 text-copper-200">
              <Plus size={11} strokeWidth={2.5} />
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({ mobileOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = user?.name || "Store user";
  const role = user?.role || "Staff";
  const initials = user?.initials || "SU";

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close menu"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-ink-950/50 lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] flex-col bg-brand-950 text-white transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-5 pb-5 pt-6">
          <LogoMark />
          <div className="min-w-0">
            <p className="font-display text-[20px] font-semibold leading-tight">Al-Shifa</p>
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-copper-300/80">
              Pharmacy
            </p>
          </div>
        </div>

        <div className="mx-5 mb-4 border-y border-white/10 py-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/35">Branch</p>
          <p className="mt-1 truncate text-[12px] font-medium text-white/90">Gulberg III, Lahore</p>
          <p className="text-[10px] text-white/40">Main branch · Est. 2009</p>
        </div>

        <nav className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-2.5 pb-3">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1 px-3 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavItem key={item.to} item={item} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 px-1 py-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-copper-400/15 text-[10px] font-semibold text-copper-200 ring-1 ring-inset ring-copper-300/20">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium text-white/90">{name}</p>
              <p className="truncate text-[10px] text-white/40">{role}</p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded p-1.5 text-white/35 transition hover:bg-white/10 hover:text-white"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
