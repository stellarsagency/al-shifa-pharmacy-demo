import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  Boxes,
  CalendarClock,
  CircleDollarSign,
  PackageX,
  SlidersHorizontal,
  Truck,
} from "lucide-react";
import { endpoints } from "../lib/api";
import { batchStatusMeta, currency, daysLabel, shortDate } from "../lib/format";
import CategoryIcon from "../lib/CategoryIcon";
import Badge from "../components/Badge";
import Modal from "../components/Modal";
import { useToast } from "../components/Toast";
import {
  EmptyState,
  ErrorBlock,
  Field,
  LoadingBlock,
  PageHeader,
  SearchInput,
  StatCard,
} from "../components/UI";

const TABS = [
  { key: "all", label: "All batches" },
  { key: "near", label: "Near expiry" },
  { key: "expired", label: "Expired" },
  { key: "ok", label: "Healthy" },
];

export default function Inventory() {
  const [params, setParams] = useSearchParams();
  const activeTab = params.get("tab") || "all";
  const [search, setSearch] = useState("");
  const [adjusting, setAdjusting] = useState(null);
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const toast = useToast();

  const batchesQuery = useQuery({
    queryKey: ["batches"],
    queryFn: () => endpoints.batches({}),
  });

  const batches = batchesQuery.data || [];

  const counts = useMemo(
    () => ({
      all: batches.filter((batch) => batch.quantity > 0).length,
      near: batches.filter((batch) => batch.status === "near_expiry" || batch.status === "critical").length,
      expired: batches.filter((batch) => batch.status === "expired").length,
      ok: batches.filter((batch) => batch.status === "ok").length,
    }),
    [batches]
  );

  const stats = useMemo(() => {
    const inStock = batches.filter((batch) => batch.quantity > 0);
    return {
      units: inStock.reduce((total, batch) => total + batch.quantity, 0),
      value: inStock.reduce((total, batch) => total + batch.quantity * Number(batch.cost_price), 0),
      batches: inStock.length,
      alerts: counts.near + counts.expired,
    };
  }, [batches, counts]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return batches.filter((batch) => {
      if (activeTab === "near" && !["near_expiry", "critical"].includes(batch.status)) return false;
      if (activeTab === "expired" && batch.status !== "expired") return false;
      if (activeTab === "ok" && batch.status !== "ok") return false;
      if (!term) return true;
      return `${batch.product_name} ${batch.batch_no} ${batch.company_name}`.toLowerCase().includes(term);
    });
  }, [batches, activeTab, search]);

  function openAdjust(batch) {
    setAdjusting(batch);
    setDelta("");
    setNote("");
  }

  async function saveAdjustment() {
    const change = Number(delta);
    if (!change) {
      toast.error("Quantity change likhein (+ ya -).");
      return;
    }
    setSaving(true);
    try {
      await endpoints.adjustStock({
        batch_id: adjusting.id,
        quantity_delta: change,
        note: note || "Manual stock adjustment",
      });
      toast.success(`Batch ${adjusting.batch_no} adjusted by ${change > 0 ? "+" : ""}${change}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["batches"] }),
        queryClient.invalidateQueries({ queryKey: ["pos-batches"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      setAdjusting(null);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (batchesQuery.isLoading) return <LoadingBlock label="Counting the shelves…" />;
  if (batchesQuery.error) return <ErrorBlock error={batchesQuery.error} onRetry={batchesQuery.refetch} />;

  const previewQty = adjusting ? adjusting.quantity + Number(delta || 0) : 0;

  return (
    <div>
      <PageHeader
        eyebrow="Inventory"
        title="Stock & batches"
        subtitle="Batch-wise stock with expiry, cost and adjustments."
      >
        <Link to="/purchases/new" className="btn-primary">
          <Truck size={16} /> Receive stock
        </Link>
      </PageHeader>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Units on shelf" value={stats.units.toLocaleString("en-PK")} icon={Boxes} hint={`${stats.batches} active batches`} />
        <StatCard label="Stock value" value={currency(stats.value)} icon={CircleDollarSign} tone="blue" hint="At purchase cost" />
        <StatCard label="Expiry alerts" value={stats.alerts} icon={CalendarClock} tone="amber" hint="Near expiry + expired" />
        <StatCard label="Expired units" value={batches.filter((b) => b.status === "expired").reduce((t, b) => t + b.quantity, 0)} icon={PackageX} tone="rose" hint="Blocked for sale" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-ink-100 p-4">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  if (tab.key === "all") next.delete("tab");
                  else next.set("tab", tab.key);
                  setParams(next, { replace: true });
                }}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-bold transition ${
                  activeTab === tab.key ? "bg-ink-950 text-white" : "bg-ink-100 text-ink-500 hover:bg-ink-200"
                }`}
              >
                {tab.label}
                <span className={`ml-1.5 ${activeTab === tab.key ? "text-white/50" : "text-ink-400"}`}>
                  {counts[tab.key]}
                </span>
              </button>
            ))}
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search medicine, batch, company…" className="ml-auto min-w-[240px] flex-1 sm:max-w-xs" />
        </div>

        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th className="th">Medicine</th>
                <th className="th">Batch</th>
                <th className="th">Expiry</th>
                <th className="th text-right">Qty</th>
                <th className="th text-right">Cost</th>
                <th className="th">Status</th>
                <th className="th text-right">Adjust</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((batch) => {
                const meta = batchStatusMeta(batch.status);
                return (
                  <tr key={batch.id} className="transition hover:bg-ink-50/60">
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                          <CategoryIcon name={batch.category_name} size={14} />
                        </div>
                        <div>
                          <p className="text-[13px] font-bold text-ink-900">{batch.product_name}</p>
                          <p className="text-[10px] text-ink-400">{batch.company_name} · {batch.category_name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td font-mono text-[11px] font-semibold text-ink-600">{batch.batch_no}</td>
                    <td className="td">
                      <p className="text-[12px] font-semibold text-ink-800">{shortDate(batch.expiry)}</p>
                      <p className={`text-[10px] ${batch.days_to_expiry < 0 ? "text-rose-600" : batch.days_to_expiry <= 90 ? "text-amber-600" : "text-ink-400"}`}>
                        {daysLabel(batch.days_to_expiry)}
                      </p>
                    </td>
                    <td className="td text-right font-mono text-[12px] font-bold text-ink-900">{batch.quantity}</td>
                    <td className="td text-right text-[12px]">{currency(batch.cost_price, 2)}</td>
                    <td className="td"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                    <td className="td text-right">
                      <button onClick={() => openAdjust(batch)} className="rounded-lg p-2 text-ink-400 transition hover:bg-brand-50 hover:text-brand-700" title="Adjust stock">
                        <SlidersHorizontal size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <EmptyState
            title="No batches in this view"
            description="Change the tab or search term to see more stock."
            icon={ArrowDownToLine}
          />
        )}
      </div>

      <Modal
        open={Boolean(adjusting)}
        onClose={() => setAdjusting(null)}
        title="Adjust batch stock"
        description={adjusting ? `${adjusting.product_name} · Batch ${adjusting.batch_no}` : ""}
        footer={
          <>
            <button onClick={() => setAdjusting(null)} className="btn-outline">Cancel</button>
            <button onClick={saveAdjustment} disabled={saving} className="btn-primary">
              {saving ? "Saving…" : "Apply adjustment"}
            </button>
          </>
        }
      >
        {adjusting && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-ink-50 p-3 text-center">
                <p className="text-[9px] font-bold uppercase tracking-wider text-ink-400">Current</p>
                <p className="mt-1 font-display text-xl font-bold text-ink-950">{adjusting.quantity}</p>
              </div>
              <div className="rounded-xl bg-brand-50 p-3 text-center">
                <p className="text-[9px] font-bold uppercase tracking-wider text-brand-600">New qty</p>
                <p className="mt-1 font-display text-xl font-bold text-brand-900">{previewQty}</p>
              </div>
              <div className="rounded-xl bg-ink-50 p-3 text-center">
                <p className="text-[9px] font-bold uppercase tracking-wider text-ink-400">Expiry</p>
                <p className="mt-1 text-sm font-bold text-ink-800">{shortDate(adjusting.expiry)}</p>
              </div>
            </div>
            <Field label="Quantity change" hint="Positive to add stock, negative to remove (e.g. -3 for damage).">
              <input type="number" className="input" value={delta} onChange={(event) => setDelta(event.target.value)} placeholder="+10 or -2" autoFocus />
            </Field>
            <Field label="Reason / note">
              <input className="input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Stock count correction, damage, return…" />
            </Field>
            {previewQty < 0 && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[11px] font-semibold text-rose-700">
                Adjustment would make the batch negative — not allowed.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
