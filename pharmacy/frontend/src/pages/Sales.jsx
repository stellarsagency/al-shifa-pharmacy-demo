import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CircleDollarSign, HandCoins, Printer, ReceiptText, ShoppingBag } from "lucide-react";
import { endpoints } from "../lib/api";
import { currency, dayMonth, statusMeta } from "../lib/format";
import Badge from "../components/Badge";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, SearchInput, StatCard } from "../components/UI";

export default function Sales() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const salesQuery = useQuery({ queryKey: ["sales"], queryFn: () => endpoints.sales() });
  const sales = salesQuery.data || [];

  const stats = useMemo(() => {
    const total = sales.reduce((sum, sale) => sum + Number(sale.total), 0);
    const paid = sales.reduce((sum, sale) => sum + Number(sale.paid), 0);
    return { total, paid, outstanding: total - paid, count: sales.length };
  }, [sales]);

  const filtered = sales.filter((sale) => {
    if (status !== "all" && sale.status !== status) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return `${sale.invoice_no} ${sale.customer_name || "walk-in"} ${sale.cashier_name || ""}`
      .toLowerCase()
      .includes(term);
  });

  if (salesQuery.isLoading) return <LoadingBlock label="Loading invoice register…" />;
  if (salesQuery.error) return <ErrorBlock error={salesQuery.error} onRetry={salesQuery.refetch} />;

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        subtitle="Counter invoices with customer, payment status and balance."
      >
        <Link to="/sales/new" className="btn-primary">
          <ShoppingBag size={16} /> New sale
        </Link>
      </PageHeader>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Invoices" value={stats.count} icon={ReceiptText} hint="Demo period" />
        <StatCard label="Billed revenue" value={currency(stats.total)} icon={CircleDollarSign} tone="blue" hint="Including GST" />
        <StatCard label="Collected" value={currency(stats.paid)} icon={HandCoins} tone="violet" hint="Cash + digital + card" />
        <StatCard label="Outstanding" value={currency(stats.outstanding)} icon={Printer} tone="amber" hint="Credit / partial" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-ink-100 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search invoice, customer, cashier…" className="min-w-[240px] flex-1 sm:max-w-sm" />
          <div className="flex gap-1.5">
            {["all", "paid", "partial", "credit"].map((item) => (
              <button key={item} onClick={() => setStatus(item)} className={`rounded-full px-3 py-1.5 text-[11px] font-bold capitalize transition ${status === item ? "bg-ink-950 text-white" : "bg-ink-100 text-ink-500 hover:bg-ink-200"}`}>
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th className="th">Invoice</th>
                <th className="th">Customer</th>
                <th className="th">Cashier</th>
                <th className="th">Date</th>
                <th className="th text-right">Items</th>
                <th className="th text-right">Total</th>
                <th className="th text-right">Paid</th>
                <th className="th text-right">Balance</th>
                <th className="th">Status</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((sale) => {
                const meta = statusMeta(sale.status);
                return (
                  <tr key={sale.id} className="transition hover:bg-ink-50/60">
                    <td className="td font-mono text-[12px] font-semibold text-ink-900">{sale.invoice_no}</td>
                    <td className="td">
                      <p className="text-[13px] font-semibold text-ink-900">{sale.customer_name || "Walk-in customer"}</p>
                      <p className="text-[10px] text-ink-400">{sale.customer_phone || "No phone"}</p>
                    </td>
                    <td className="td text-[12px]">{sale.cashier_name || "—"}</td>
                    <td className="td text-[12px]">{dayMonth(sale.date)}</td>
                    <td className="td text-right font-mono text-[12px]">{sale.items?.length || 0}</td>
                    <td className="td text-right text-[12px] font-bold text-ink-900">{currency(sale.total)}</td>
                    <td className="td text-right text-[12px]">{currency(sale.paid)}</td>
                    <td className={`td text-right text-[12px] font-semibold ${Number(sale.balance) > 0 ? "text-amber-700" : "text-ink-400"}`}>{currency(sale.balance)}</td>
                    <td className="td"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                    <td className="td text-right">
                      <Link to={`/print/sale/${sale.id}`} className="inline-flex rounded-lg p-1.5 text-ink-400 transition hover:bg-brand-50 hover:text-brand-700" title="Print invoice">
                        <ArrowUpRight size={15} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <EmptyState
            title="No invoices found"
            description="Change the filter or create a new sale from the counter."
            action={<Link to="/sales/new" className="btn-primary"><ShoppingBag size={15} /> New sale</Link>}
          />
        )}
      </div>
    </div>
  );
}
