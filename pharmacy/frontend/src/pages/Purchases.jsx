import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CircleDollarSign, PackageCheck, Plus, Truck, Wallet } from "lucide-react";
import { endpoints } from "../lib/api";
import { currency, shortDate } from "../lib/format";
import Badge from "../components/Badge";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, SearchInput, StatCard } from "../components/UI";

export default function Purchases() {
  const [search, setSearch] = useState("");
  const purchasesQuery = useQuery({
    queryKey: ["purchases"],
    queryFn: () => endpoints.purchases(),
  });
  const purchases = purchasesQuery.data || [];

  const stats = useMemo(() => {
    const total = purchases.reduce((sum, purchase) => sum + Number(purchase.total), 0);
    const paid = purchases.reduce((sum, purchase) => sum + Number(purchase.paid), 0);
    return { total, paid, outstanding: total - paid, count: purchases.length };
  }, [purchases]);

  const filtered = purchases.filter((purchase) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return `${purchase.invoice_no} ${purchase.vendor_name}`.toLowerCase().includes(term);
  });

  if (purchasesQuery.isLoading) return <LoadingBlock label="Loading purchase register…" />;
  if (purchasesQuery.error) return <ErrorBlock error={purchasesQuery.error} onRetry={purchasesQuery.refetch} />;

  return (
    <div>
      <PageHeader
        eyebrow="Procurement"
        title="Purchases"
        subtitle="Distributor invoices, stock intake and vendor balances."
      >
        <Link to="/purchases/new" className="btn-primary">
          <Plus size={16} /> New purchase
        </Link>
      </PageHeader>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Purchase invoices" value={stats.count} icon={Truck} hint="This demo period" />
        <StatCard label="Total purchased" value={currency(stats.total)} icon={CircleDollarSign} tone="blue" hint="At cost" />
        <StatCard label="Paid to vendors" value={currency(stats.paid)} icon={PackageCheck} tone="violet" hint="Settled amount" />
        <StatCard label="Vendor balance" value={currency(stats.outstanding)} icon={Wallet} tone="amber" hint="Outstanding payable" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-4">
          <div>
            <h3 className="section-title">Purchase register</h3>
            <p className="mt-1 text-xs text-ink-400">Every stock intake with its batch and expiry</p>
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search invoice or vendor…" className="min-w-[240px] sm:max-w-xs" />
        </div>

        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th className="th">Invoice</th>
                <th className="th">Vendor</th>
                <th className="th">Date</th>
                <th className="th text-right">Items</th>
                <th className="th text-right">Total</th>
                <th className="th text-right">Paid</th>
                <th className="th text-right">Balance</th>
                <th className="th">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((purchase) => (
                <tr key={purchase.id} className="transition hover:bg-ink-50/60">
                  <td className="td font-mono text-[12px] font-semibold text-ink-900">{purchase.invoice_no}</td>
                  <td className="td">
                    <p className="text-[13px] font-semibold text-ink-900">{purchase.vendor_name}</p>
                    <p className="text-[10px] text-ink-400">{purchase.notes || "Stock received"}</p>
                  </td>
                  <td className="td text-[12px]">{shortDate(purchase.date)}</td>
                  <td className="td text-right font-mono text-[12px]">{purchase.items?.length || 0}</td>
                  <td className="td text-right text-[12px] font-bold text-ink-900">{currency(purchase.total)}</td>
                  <td className="td text-right text-[12px]">{currency(purchase.paid)}</td>
                  <td className="td text-right text-[12px] font-semibold text-amber-700">{currency(purchase.balance)}</td>
                  <td className="td">
                    <Badge tone={purchase.status === "paid" ? "green" : purchase.status === "partial" ? "amber" : "red"}>
                      {purchase.status === "paid" ? "Paid" : purchase.status === "partial" ? "Partial" : "Credit"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <EmptyState
            title="No purchase invoices"
            description="Record your first distributor purchase to bring stock into the shelves."
            action={<Link to="/purchases/new" className="btn-primary"><Plus size={15} /> New purchase</Link>}
          />
        )}
      </div>
    </div>
  );
}
