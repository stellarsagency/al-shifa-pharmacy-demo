import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  CircleDollarSign,
  HandCoins,
  PackageX,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { endpoints } from "../lib/api";
import { batchStatusMeta, compact, currency, daysLabel, shortDate, tierLabel } from "../lib/format";
import Badge from "../components/Badge";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, StatCard } from "../components/UI";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "products", label: "Products" },
  { key: "customers", label: "Customers" },
  { key: "stock", label: "Stock" },
  { key: "expiry", label: "Expiry" },
  { key: "receivables", label: "Receivables" },
  { key: "payables", label: "Payables" },
];

const COLORS = ["#1d3930", "#a34d2b", "#5da286", "#cf7f50", "#8d7b64", "#2d6a54", "#d3c5ae", "#7a3d25"];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 shadow-lift">
      <p className="text-[10px] font-medium text-ink-400">{label}</p>
      {payload.map((item) => (
        <p key={item.dataKey} className="mt-0.5 text-[12px] font-bold" style={{ color: item.color }}>
          {item.name}: {currency(item.value)}
        </p>
      ))}
    </div>
  );
}

export default function Reports() {
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState("overview");
  const reportsQuery = useQuery({
    queryKey: ["reports", days],
    queryFn: () => endpoints.reports({ days }),
  });

  if (reportsQuery.isLoading) return <LoadingBlock label="Crunching the numbers…" />;
  if (reportsQuery.error) return <ErrorBlock error={reportsQuery.error} onRetry={reportsQuery.refetch} />;

  const data = reportsQuery.data;
  const { summary, sales_by_day, top_products, by_category, top_customers, stock, expiry, receivables, payables } = data;
  const maxRevenue = Math.max(...top_products.map((product) => product.revenue), 1);

  return (
    <div>
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        subtitle="Sales, profit, stock and party balances for the selected period."
      >
        <div className="flex items-center gap-1 rounded-xl border border-ink-200 bg-white p-1">
          <CalendarRange size={14} className="ml-2 text-ink-400" />
          {[7, 30, 90].map((range) => (
            <button
              key={range}
              onClick={() => setDays(range)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                days === range ? "bg-ink-950 text-white" : "text-ink-500 hover:bg-ink-100"
              }`}
            >
              {range}d
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={currency(summary.revenue)} icon={CircleDollarSign} hint={`${summary.invoices} invoices`} />
        <StatCard label="Gross profit" value={currency(summary.profit)} icon={TrendingUp} tone="blue" hint={summary.revenue ? `${Math.round((summary.profit / summary.revenue) * 100)}% margin` : "No sales"} />
        <StatCard label="Average invoice" value={currency(summary.average_invoice)} icon={ReceiptText} tone="violet" hint={`${summary.units_sold} units sold`} />
        <StatCard label="Tax collected" value={currency(summary.tax)} icon={Wallet} tone="amber" hint={`Discount ${currency(summary.discount)}`} />
      </div>

      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto">
        {TABS.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-bold transition ${
              tab === item.key ? "bg-ink-950 text-white" : "bg-white text-ink-500 ring-1 ring-inset ring-ink-200/70 hover:text-ink-800"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-5">
          <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            <div className="card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="section-title">Revenue & profit</h3>
                  <p className="mt-1 text-xs text-ink-400">Daily movement · last {days} days</p>
                </div>
                <span className="rounded-lg bg-ink-100 px-2.5 py-1 text-[10px] font-bold text-ink-500">
                  {currency(summary.revenue)} total
                </span>
              </div>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sales_by_day} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2d6a54" stopOpacity={0.18} />
                        <stop offset="100%" stopColor="#2d6a54" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#b8622f" stopOpacity={0.16} />
                        <stop offset="100%" stopColor="#b8622f" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e7ddcc" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#b3a188", fontSize: 10 }} dy={8} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: "#d3c5ae", fontSize: 10 }} tickFormatter={compact} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#2d6a54" strokeWidth={2.2} fill="url(#revFill)" />
                    <Area type="monotone" dataKey="profit" name="Profit" stroke="#b8622f" strokeWidth={1.8} fill="url(#profitFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 sm:p-6">
              <div className="mb-2">
                <h3 className="section-title">Category mix</h3>
                <p className="mt-1 text-xs text-ink-400">Revenue share by product category</p>
              </div>
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={by_category} dataKey="revenue" nameKey="name" innerRadius={56} outerRadius={88} paddingAngle={3} stroke="none">
                      {by_category.map((entry, index) => (
                        <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => currency(value)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {by_category.slice(0, 6).map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-1.5 text-[10px] font-semibold text-ink-500">
                    <span className="h-2 w-2 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
                    <span className="truncate">{entry.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Top products</h3>
              <div className="space-y-3">
                {top_products.slice(0, 6).map((product, index) => (
                  <div key={`${product.name}-${index}`}>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-bold text-ink-900">{product.name}</p>
                        <p className="text-[10px] text-ink-400">{product.company} · {product.quantity} units</p>
                      </div>
                      <span className="text-[12px] font-bold text-ink-900">{currency(product.revenue)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-ink-100">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max((product.revenue / maxRevenue) * 100, 4)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-5 sm:p-6">
              <h3 className="section-title mb-4">Revenue by category</h3>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={by_category} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid stroke="#e7ddcc" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "#d3c5ae", fontSize: 10 }} tickFormatter={compact} />
                    <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={78} tick={{ fill: "#6e5f4d", fontSize: 10 }} />
                    <Tooltip formatter={(value) => currency(value)} cursor={{ fill: "#faf7f0" }} />
                    <Bar dataKey="revenue" radius={[0, 4, 4, 0]} fill="#3d8569" barSize={13} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="card overflow-hidden">
          <div className="p-5">
            <h3 className="section-title">Product performance</h3>
            <p className="mt-1 text-xs text-ink-400">Units, revenue and profit in the selected period</p>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="th">#</th>
                  <th className="th">Product</th>
                  <th className="th">Company</th>
                  <th className="th">Category</th>
                  <th className="th text-right">Units</th>
                  <th className="th text-right">Revenue</th>
                  <th className="th text-right">Profit</th>
                </tr>
              </thead>
              <tbody>
                {top_products.map((product, index) => (
                  <tr key={`${product.name}-${index}`} className="hover:bg-ink-50/60">
                    <td className="td font-mono text-[11px] text-ink-400">{String(index + 1).padStart(2, "0")}</td>
                    <td className="td text-[13px] font-bold text-ink-900">{product.name}</td>
                    <td className="td text-[12px]">{product.company}</td>
                    <td className="td text-[12px]">{product.category}</td>
                    <td className="td text-right font-mono text-[12px]">{product.quantity}</td>
                    <td className="td text-right text-[12px] font-bold">{currency(product.revenue)}</td>
                    <td className="td text-right text-[12px] font-semibold text-brand-700">{currency(product.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!top_products.length && <EmptyState title="No product sales in this range" />}
        </div>
      )}

      {tab === "customers" && (
        <div className="card overflow-hidden">
          <div className="p-5">
            <h3 className="section-title">Customer performance</h3>
            <p className="mt-1 text-xs text-ink-400">Top buyers by revenue</p>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="th">Customer</th>
                  <th className="th">Rate tier</th>
                  <th className="th text-right">Invoices</th>
                  <th className="th text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {top_customers.map((customer, index) => (
                  <tr key={`${customer.name}-${index}`} className="hover:bg-ink-50/60">
                    <td className="td text-[13px] font-bold text-ink-900">{customer.name}</td>
                    <td className="td">
                      <Badge tone={customer.tier === "technician" ? "purple" : customer.tier === "wholesale" ? "blue" : "green"}>
                        {tierLabel(customer.tier)}
                      </Badge>
                    </td>
                    <td className="td text-right font-mono text-[12px]">{customer.invoices}</td>
                    <td className="td text-right text-[12px] font-bold">{currency(customer.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!top_customers.length && <EmptyState title="No customer sales in this range" />}
        </div>
      )}

      {tab === "stock" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Stock value" value={currency(stock.value)} icon={CircleDollarSign} hint="At purchase cost" />
            <StatCard label="Units on shelf" value={stock.units.toLocaleString("en-PK")} icon={ArrowUpRight} tone="blue" hint={`${stock.products} products`} />
            <StatCard label="Low stock" value={stock.low_stock.length} icon={ArrowDownRight} tone="amber" hint="Reorder soon" />
          </div>
          <div className="card overflow-hidden">
            <div className="p-5">
              <h3 className="section-title">Low stock products</h3>
              <p className="mt-1 text-xs text-ink-400">At or below reorder level</p>
            </div>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th className="th">Product</th>
                    <th className="th">Company</th>
                    <th className="th text-right">Stock</th>
                    <th className="th text-right">Reorder</th>
                    <th className="th text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {stock.low_stock.map((product) => (
                    <tr key={product.id} className="hover:bg-ink-50/60">
                      <td className="td text-[13px] font-bold text-ink-900">{product.name}</td>
                      <td className="td text-[12px]">{product.company_name}</td>
                      <td className="td text-right font-mono text-[12px] font-bold text-amber-700">{product.total_stock}</td>
                      <td className="td text-right font-mono text-[12px]">{product.reorder_level}</td>
                      <td className="td text-right text-[12px]">{currency(product.stock_value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!stock.low_stock.length && <EmptyState title="No low stock products" description="Every medicine is above its reorder level." />}
          </div>
        </div>
      )}

      {tab === "expiry" && (
        <div className="card overflow-hidden">
          <div className="p-5">
            <h3 className="section-title">Expiry exposure</h3>
            <p className="mt-1 text-xs text-ink-400">Batches expiring within 120 days</p>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="th">Medicine</th>
                  <th className="th">Batch</th>
                  <th className="th">Expiry</th>
                  <th className="th text-right">Qty</th>
                  <th className="th text-right">Cost value</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {expiry.map((batch) => {
                  const meta = batchStatusMeta(batch.status);
                  return (
                    <tr key={batch.id} className="hover:bg-ink-50/60">
                      <td className="td">
                        <p className="text-[13px] font-bold text-ink-900">{batch.product_name}</p>
                        <p className="text-[10px] text-ink-400">{batch.company_name}</p>
                      </td>
                      <td className="td font-mono text-[11px]">{batch.batch_no}</td>
                      <td className="td">
                        <p className="text-[12px] font-semibold">{shortDate(batch.expiry)}</p>
                        <p className="text-[10px] text-ink-400">{daysLabel(batch.days_to_expiry)}</p>
                      </td>
                      <td className="td text-right font-mono text-[12px]">{batch.quantity}</td>
                      <td className="td text-right text-[12px]">{currency(batch.quantity * Number(batch.cost_price))}</td>
                      <td className="td"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!expiry.length && <EmptyState title="No expiry risk" description="No batches expire in the next 120 days." />}
        </div>
      )}

      {tab === "receivables" && (
        <div className="card overflow-hidden">
          <div className="p-5">
            <h3 className="section-title">Customer receivables</h3>
            <p className="mt-1 text-xs text-ink-400">Outstanding khata by customer and technician</p>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="th">Customer</th>
                  <th className="th">Phone</th>
                  <th className="th">Rate tier</th>
                  <th className="th text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {receivables.map((party) => (
                  <tr key={party.id} className="hover:bg-ink-50/60">
                    <td className="td text-[13px] font-bold text-ink-900">{party.name}</td>
                    <td className="td text-[12px]">{party.phone || "—"}</td>
                    <td className="td">
                      <Badge tone={party.tier === "technician" ? "purple" : party.tier === "wholesale" ? "blue" : "green"}>{tierLabel(party.tier)}</Badge>
                    </td>
                    <td className="td text-right text-[13px] font-bold text-amber-700">{currency(party.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!receivables.length && <EmptyState title="No receivables" description="All customer khatas are settled." />}
        </div>
      )}

      {tab === "payables" && (
        <div className="card overflow-hidden">
          <div className="p-5">
            <h3 className="section-title">Vendor payables</h3>
            <p className="mt-1 text-xs text-ink-400">Outstanding distributor balances</p>
          </div>
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th className="th">Vendor</th>
                  <th className="th">Company</th>
                  <th className="th text-right">Payable</th>
                </tr>
              </thead>
              <tbody>
                {payables.map((party) => (
                  <tr key={party.id} className="hover:bg-ink-50/60">
                    <td className="td text-[13px] font-bold text-ink-900">{party.name}</td>
                    <td className="td text-[12px]">{party.company || "—"}</td>
                    <td className="td text-right text-[13px] font-bold text-rose-700">{currency(party.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!payables.length && <EmptyState title="No payables" description="All vendor balances are settled." />}
        </div>
      )}
    </div>
  );
}
