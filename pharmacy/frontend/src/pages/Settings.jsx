import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ReceiptText, RefreshCw, Save } from "lucide-react";
import { endpoints } from "../lib/api";
import { useToast } from "../components/Toast";
import { ErrorBlock, Field, LoadingBlock, PageHeader } from "../components/UI";

export default function Settings() {
  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: endpoints.settings });
  const dashboardQuery = useQuery({ queryKey: ["dashboard"], queryFn: endpoints.dashboard });
  const queryClient = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (settingsQuery.data) setForm(settingsQuery.data);
  }, [settingsQuery.data]);

  if (settingsQuery.isLoading) return <LoadingBlock label="Loading store settings…" />;
  if (settingsQuery.error) return <ErrorBlock error={settingsQuery.error} onRetry={settingsQuery.refetch} />;

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveSettings() {
    setSaving(true);
    try {
      await endpoints.updateSettings(form);
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Store settings saved.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function resetDemo() {
    const confirmed = window.confirm(
      "Reset demo data? This will replace all sales, purchases, parties and stock with a fresh seeded dataset."
    );
    if (!confirmed) return;
    setResetting(true);
    try {
      await endpoints.resetDemo();
      queryClient.clear();
      toast.success("Fresh demo dataset loaded.");
      navigate("/");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setResetting(false);
    }
  }

  if (!form) return null;

  return (
    <div>
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        subtitle="Store details, billing and demo controls."
      >
        <button onClick={saveSettings} disabled={saving} className="btn-primary">
          <Save size={16} /> {saving ? "Saving…" : "Save settings"}
        </button>
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <div className="card p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <Building2 size={18} />
              </div>
              <div>
                <h3 className="section-title">Store identity</h3>
                <p className="text-xs text-ink-400">Printed on every invoice header</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Store name" className="sm:col-span-2">
                <input className="input" value={form.store_name} onChange={(event) => update("store_name", event.target.value)} />
              </Field>
              <Field label="Tagline" className="sm:col-span-2">
                <input className="input" value={form.tagline} onChange={(event) => update("tagline", event.target.value)} />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <input className="input" value={form.address} onChange={(event) => update("address", event.target.value)} />
              </Field>
              <Field label="Phone">
                <input className="input" value={form.phone} onChange={(event) => update("phone", event.target.value)} />
              </Field>
              <Field label="License number">
                <input className="input" value={form.license_no} onChange={(event) => update("license_no", event.target.value)} />
              </Field>
              <Field label="NTN">
                <input className="input" value={form.ntn} onChange={(event) => update("ntn", event.target.value)} />
              </Field>
              <Field label="Currency">
                <input className="input bg-ink-50" value={form.currency} readOnly />
              </Field>
            </div>
          </div>

          <div className="card p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <ReceiptText size={18} />
              </div>
              <div>
                <h3 className="section-title">Billing & tax</h3>
                <p className="text-xs text-ink-400">Invoice numbering and GST behaviour</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Invoice prefix">
                <input className="input font-mono" value={form.invoice_prefix} onChange={(event) => update("invoice_prefix", event.target.value.toUpperCase())} />
              </Field>
              <Field label="GST / tax rate (%)">
                <input type="number" step="0.01" className="input" value={form.tax_rate} onChange={(event) => update("tax_rate", event.target.value)} />
              </Field>
              <Field label="Default receipt size">
                <select className="input" value={form.receipt_size} onChange={(event) => update("receipt_size", event.target.value)}>
                  <option value="a4">A4 invoice</option>
                  <option value="thermal">80mm thermal</option>
                </select>
              </Field>
              <Field label="Footer note" className="sm:col-span-2">
                <textarea rows={3} className="input resize-none" value={form.footer_note} onChange={(event) => update("footer_note", event.target.value)} />
              </Field>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl bg-brand-950 p-5 text-ink-50 shadow-lift">
            <img
              src="/static/pharmacy-img/medicines.jpg"
              alt="Medicines"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-950 via-brand-950/85 to-brand-950/30" />
            <div className="relative">
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-copper-300">
                Workspace
              </p>
              <h3 className="mt-2 font-display text-[24px] font-semibold leading-tight">
                Al-Shifa Pharmacy
              </h3>
              <p className="mt-1 text-[11px] text-white/55">Gulberg III, Lahore · Main branch</p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-center">
                <div>
                  <p className="font-display text-[20px] font-semibold">{dashboardQuery.data?.counts?.products ?? "—"}</p>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-white/45">Medicines</p>
                </div>
                <div>
                  <p className="font-display text-[20px] font-semibold">{dashboardQuery.data?.counts?.invoices ?? "—"}</p>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-white/45">Invoices</p>
                </div>
                <div>
                  <p className="font-display text-[20px] font-semibold">{dashboardQuery.data?.counts?.batches ?? "—"}</p>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-white/45">Batches</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="section-title">Demo dataset</h3>
            <p className="mt-1 text-[12px] leading-5 text-ink-500">
              Sample data for the client walkthrough. Reset after a demo to restore fresh dates and stock.
            </p>
            <div className="mt-4 divide-y divide-ink-100 rounded-lg border border-ink-200">
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-[12px] text-ink-600">Medicines</span>
                <span className="text-[12px] font-semibold text-ink-900">{dashboardQuery.data?.counts?.products ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-[12px] text-ink-600">Invoices</span>
                <span className="text-[12px] font-semibold text-ink-900">{dashboardQuery.data?.counts?.invoices ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-[12px] text-ink-600">Batches</span>
                <span className="text-[12px] font-semibold text-ink-900">{dashboardQuery.data?.counts?.batches ?? "—"}</span>
              </div>
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-[12px] text-ink-600">Customers / technicians</span>
                <span className="text-[12px] font-semibold text-ink-900">
                  {dashboardQuery.data?.counts?.customers ?? "—"} / {dashboardQuery.data?.counts?.technicians ?? "—"}
                </span>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="section-title">Demo controls</h3>
            <p className="mt-1 text-[12px] leading-5 text-ink-500">
              Reset rebuilds the catalogue, batches, parties, purchases and 30 days of invoices with dates
              relative to today.
            </p>
            <button onClick={resetDemo} disabled={resetting} className="btn-outline mt-3 w-full">
              <RefreshCw size={14} className={resetting ? "animate-spin" : ""} />
              {resetting ? "Resetting demo…" : "Reset demo data"}
            </button>
            <div className="mt-3 rounded-lg bg-ink-900 px-3 py-2.5 font-mono text-[10px] text-ink-200">
              <span className="text-ink-500">$ </span>python manage.py seed_pharmacy
            </div>
          </div>

          <div className="card p-5">
            <h3 className="section-title mb-3">System information</h3>
            <dl className="space-y-0 divide-y divide-ink-100 text-[12px]">
              <div className="flex justify-between py-2">
                <dt className="text-ink-500">Version</dt>
                <dd className="font-medium text-ink-800">1.0.0 · demo</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-ink-500">Frontend</dt>
                <dd className="font-medium text-ink-800">React 19 · Vite · Tailwind</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-ink-500">Backend</dt>
                <dd className="font-medium text-ink-800">Django 5.2 · DRF</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-ink-500">Database</dt>
                <dd className="font-medium text-ink-800">SQLite</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-ink-500">Price tiers</dt>
                <dd className="font-medium text-ink-800">Retail · Technician · Wholesale</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
