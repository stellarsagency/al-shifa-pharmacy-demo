import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Boxes,
  CalendarClock,
  PackageX,
  Plus,
  ShoppingBag,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { endpoints } from "../lib/api";
import { compact, currency, dayMonth, statusMeta, tierLabel } from "../lib/format";
import Badge from "../components/Badge";
import { ErrorBlock, LoadingBlock } from "../components/UI";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 shadow-lift">
      <p className="text-[10px] font-medium text-ink-400">{label}</p>
      <p className="mt-0.5 text-[12px] font-semibold text-ink-950">{currency(payload[0].value)}</p>
    </div>
  );
}

export default function Dashboard() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: endpoints.dashboard,
  });

  if (isLoading) return <LoadingBlock label="Loading today's overview…" />;
  if (error) return <ErrorBlock error={error} onRetry={refetch} />;

  const { today, month, counts, receivables, payables, series, top_products, recent_sales } = data;
  const maxRevenue = Math.max(...top_products.map((product) => product.revenue), 1);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-brand-950 text-ink-50 shadow-lift">
        <img
          src="/static/pharmacy-img/pharmacist.jpg"
          alt="Pharmacist at Al-Shifa Pharmacy"
          className="absolute inset-0 h-full w-full object-cover object-[62%_32%] opacity-70"
        />
        <div className="absolute inset-0 bg-brand-950/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950 via-brand-950/92 to-brand-950/60" />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.35fr_1fr] lg:items-end">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-copper-300">
              Gulberg III outlet ·{" "}
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <h1 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] tracking-tight sm:text-[40px]">
              Pharmacy overview
            </h1>
            <p className="mt-3 max-w-md text-[13px] leading-6 text-white/65">
              Today's counter performance, stock alerts and outstanding balances — all in one place.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/sales/new" className="btn bg-ink-50 text-brand-950 hover:bg-white">
                <ShoppingBag size={15} /> New Sale
              </Link>
              <Link
                to="/purchases/new"
                className="btn border border-white/25 bg-white/[.06] text-white hover:bg-white/[.12]"
              >
                <Plus size={15} /> Purchase
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/15 bg-white/[.07] p-4 backdrop-blur-sm">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Today's sales
              </p>
              <p className="mt-2 font-display text-[26px] font-semibold leading-none">
                {currency(today.sales)}
              </p>
              <p className="mt-1.5 text-[10px] text-white/50">
                {today.invoices} invoices · {today.items_sold} units
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[.07] p-4 backdrop-blur-sm">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Gross profit
              </p>
              <p className="mt-2 font-display text-[26px] font-semibold leading-none">
                {currency(today.profit)}
              </p>
              <p className="mt-1.5 text-[10px] text-white/50">
                {today.sales ? `${Math.round((today.profit / today.sales) * 100)}% margin` : "No sales yet"}
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[.07] p-4 backdrop-blur-sm">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Receivables
              </p>
              <p className="mt-2 font-display text-[24px] font-semibold leading-none">
                {currency(receivables)}
              </p>
              <p className="mt-1.5 text-[10px] text-white/50">Customer khata</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[.07] p-4 backdrop-blur-sm">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Payables
              </p>
              <p className="mt-2 font-display text-[24px] font-semibold leading-none">
                {currency(payables)}
              </p>
              <p className="mt-1.5 text-[10px] text-white/50">Distributor balance</p>
            </div>
          </div>
        </div>
        <div className="relative border-t border-white/10 px-6 py-3 sm:px-8">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[10px] text-white/45">
            <span>This month {currency(month.sales)}</span>
            <span>{counts.products} medicines</span>
            <span>{counts.customers} customers</span>
            <span>{counts.technicians} technicians</span>
            <span>{counts.staff} staff</span>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="section-title">Sales — last 7 days</h3>
              <p className="mt-0.5 text-[11px] text-ink-400">Daily counter revenue</p>
            </div>
            <span className="text-[12px] font-medium text-ink-600">
              Week total {currency(series.reduce((total, day) => total + day.total, 0))}
            </span>
          </div>
          <div className="h-[248px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2d6a54" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#2d6a54" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e7ddcc" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#b3a188", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#d3c5ae", fontSize: 10 }}
                  tickFormatter={(value) => compact(value)}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#b9ddcb", strokeWidth: 1 }} />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#2d6a54"
                  strokeWidth={2.5}
                  fill="url(#salesFill)"
                  activeDot={{ r: 4, fill: "#2d6a54", stroke: "#fff", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="section-title">Stock alerts</h3>
              <p className="mt-0.5 text-[11px] text-ink-400">Expiry and reorder signals</p>
            </div>
            <Link to="/inventory" className="text-[11px] font-bold text-brand-700 hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-2.5">
            <Link
              to="/inventory?tab=near"
              className="group flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-3.5 transition hover:border-amber-200"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <CalendarClock size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink-900">Near-expiry batches</p>
                <p className="text-[11px] text-ink-500">Expiring within 90 days</p>
              </div>
              <span className="font-display text-xl font-bold text-amber-700">{counts.near_expiry}</span>
            </Link>
            <Link
              to="/inventory?tab=expired"
              className="group flex items-center gap-3 rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 transition hover:border-rose-200"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <PackageX size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink-900">Expired stock</p>
                <p className="text-[11px] text-ink-500">Blocked from sale</p>
              </div>
              <span className="font-display text-xl font-bold text-rose-700">{counts.expired}</span>
            </Link>
            <Link
              to="/products?low_stock=true"
              className="group flex items-center gap-3 rounded-xl border border-ink-200/70 bg-ink-50/60 p-3.5 transition hover:border-ink-300"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-200/70 text-ink-700">
                <Boxes size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink-900">Low stock items</p>
                <p className="text-[11px] text-ink-500">At or below reorder level</p>
              </div>
              <span className="font-display text-xl font-bold text-ink-700">{counts.low_stock}</span>
            </Link>
          </div>
          <div className="mt-4 rounded-xl bg-brand-50 px-4 py-3">
            <p className="text-[11px] font-semibold text-ink-600">Catalogue summary</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="font-display text-lg font-bold text-ink-950">{counts.products}</p>
                <p className="text-[10px] font-medium text-ink-400">Medicines</p>
              </div>
              <div>
                <p className="font-display text-lg font-bold text-ink-950">{counts.customers}</p>
                <p className="text-[10px] font-medium text-ink-400">Customers</p>
              </div>
              <div>
                <p className="font-display text-lg font-bold text-ink-950">{counts.technicians}</p>
                <p className="text-[10px] font-medium text-ink-400">Technicians</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.55fr]">
        <div className="card p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="section-title">Top selling medicines</h3>
              <p className="mt-0.5 text-[11px] text-ink-400">Last 30 days by revenue</p>
            </div>
            <Link to="/reports" className="text-[11px] font-bold text-brand-700 hover:underline">
              Details
            </Link>
          </div>
          <div className="space-y-3.5">
            {top_products.map((product, index) => (
              <div key={`${product.name}-${index}`} className="group">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-ink-100 font-mono text-[10px] font-bold text-ink-500">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-ink-900">{product.name}</p>
                      <p className="truncate text-[10px] text-ink-400">{product.company}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[12px] font-bold text-ink-900">{currency(product.revenue)}</p>
                    <p className="text-[10px] text-ink-400">{product.quantity} units</p>
                  </div>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-ink-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400 transition-all"
                    style={{ width: `${Math.max((product.revenue / maxRevenue) * 100, 4)}%` }}
                  />
                </div>
              </div>
            ))}
            {!top_products.length && (
              <p className="py-8 text-center text-sm text-ink-400">No sales data yet.</p>
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-5 sm:px-6">
            <div>
              <h3 className="section-title">Recent invoices</h3>
              <p className="mt-1 text-xs text-ink-400">Latest sales from the counter</p>
            </div>
            <Link to="/sales" className="text-[11px] font-bold text-brand-700 hover:underline">
              All invoices
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="th">Invoice</th>
                  <th className="th">Customer</th>
                  <th className="th">Date</th>
                  <th className="th text-right">Total</th>
                  <th className="th text-right">Status</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody>
                {recent_sales.map((sale) => {
                  const status = statusMeta(sale.status);
                  return (
                    <tr key={sale.id} className="group transition hover:bg-ink-50/60">
                      <td className="td font-mono text-[12px] font-semibold text-ink-900">{sale.invoice_no}</td>
                      <td className="td">
                        <p className="text-[13px] font-semibold text-ink-900">
                          {sale.customer_name || "Walk-in customer"}
                        </p>
                        <p className="text-[10px] text-ink-400">
                          {tierLabel(sale.customer_tier || "retail")} rate
                        </p>
                      </td>
                      <td className="td text-[12px]">{dayMonth(sale.date)}</td>
                      <td className="td text-right text-[13px] font-bold text-ink-900">
                        {currency(sale.total)}
                      </td>
                      <td className="td text-right">
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </td>
                      <td className="td text-right">
                        <Link
                          to={`/print/sale/${sale.id}`}
                          className="inline-flex rounded-lg p-1.5 text-ink-400 transition hover:bg-brand-50 hover:text-brand-700"
                          title="Open invoice"
                        >
                          <ArrowUpRight size={15} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
