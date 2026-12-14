import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, PackagePlus, Plus, Trash2, Truck } from "lucide-react";
import { endpoints } from "../lib/api";
import { addMonthsISO, currency, todayISO } from "../lib/format";
import { useToast } from "../components/Toast";
import { Field, LoadingBlock, PageHeader } from "../components/UI";

function newRow(index) {
  return {
    key: `${Date.now()}-${index}-${Math.random()}`,
    productId: "",
    batch_no: "",
    expiry: addMonthsISO(12),
    quantity: "",
    cost_price: "",
  };
}

export default function NewPurchase() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [vendorId, setVendorId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [rows, setRows] = useState([newRow(0)]);
  const [discount, setDiscount] = useState("");
  const [paid, setPaid] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const vendorsQuery = useQuery({
    queryKey: ["purchase-vendors"],
    queryFn: () => endpoints.parties({ type: "vendor" }),
  });
  const productsQuery = useQuery({
    queryKey: ["purchase-products"],
    queryFn: () => endpoints.products({ active: "true" }),
  });

  const vendors = vendorsQuery.data || [];
  const products = productsQuery.data || [];

  const subtotal = rows.reduce(
    (total, row) => total + Number(row.quantity || 0) * Number(row.cost_price || 0),
    0
  );
  const total = Math.max(subtotal - Number(discount || 0), 0);
  const effectivePaid = paid === "" ? total : Number(paid || 0);
  const balance = Math.max(total - effectivePaid, 0);

  const selectedVendor = vendors.find((vendor) => vendor.id === Number(vendorId));

  function updateRow(key, field, value) {
    setRows((current) =>
      current.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, [field]: value };
        if (field === "productId") {
          const product = products.find((item) => item.id === Number(value));
          if (product) {
            next.cost_price = product.purchase_rate;
            next.batch_no = next.batch_no || `PB-${new Date().getFullYear()}-${String(rows.findIndex((item) => item.key === key) + 1).padStart(3, "0")}`;
          }
        }
        return next;
      })
    );
  }

  function addRow() {
    setRows((current) => [...current, newRow(current.length)]);
  }

  function removeRow(key) {
    setRows((current) => (current.length === 1 ? current : current.filter((row) => row.key !== key)));
  }

  const validRows = useMemo(
    () => rows.filter((row) => row.productId && Number(row.quantity) > 0),
    [rows]
  );

  async function savePurchase() {
    if (!vendorId) {
      toast.error("Vendor select karein.");
      return;
    }
    if (!validRows.length) {
      toast.error("Kam az kam ek medicine add karein.");
      return;
    }
    const missing = validRows.find((row) => !row.batch_no || !row.expiry);
    if (missing) {
      toast.error("Har line par batch number aur expiry zaroori hai.");
      return;
    }
    setSaving(true);
    try {
      const purchase = await endpoints.createPurchase({
        vendor_id: Number(vendorId),
        date,
        discount: Number(discount || 0),
        paid: effectivePaid,
        notes,
        items: validRows.map((row) => ({
          product_id: Number(row.productId),
          batch_no: row.batch_no,
          expiry: row.expiry,
          quantity: Number(row.quantity),
          cost_price: Number(row.cost_price || 0),
        })),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["batches"] }),
        queryClient.invalidateQueries({ queryKey: ["pos-batches"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["pos-products"] }),
        queryClient.invalidateQueries({ queryKey: ["purchases"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      toast.success(`${purchase.invoice_no} saved — stock updated.`);
      navigate("/purchases");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (vendorsQuery.isLoading || productsQuery.isLoading) {
    return <LoadingBlock label="Preparing purchase form…" />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Procurement"
        title="New purchase"
        subtitle="Receive stock with batch number and expiry."
      >
        <Link to="/purchases" className="btn-outline">
          <ArrowLeft size={15} /> Back
        </Link>
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="card p-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Vendor / distributor" className="sm:col-span-2">
                <select className="input" value={vendorId} onChange={(event) => setVendorId(event.target.value)}>
                  <option value="">Select vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.id} value={vendor.id}>{vendor.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Purchase date">
                <div className="relative">
                  <CalendarDays size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                  <input type="date" className="input pl-10" value={date} onChange={(event) => setDate(event.target.value)} />
                </div>
              </Field>
            </div>
            {selectedVendor && (
              <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl bg-ink-50 px-4 py-2.5 text-[11px]">
                <span className="font-semibold text-ink-600">{selectedVendor.company_name || selectedVendor.name}</span>
                <span className="text-ink-400">{selectedVendor.phone}</span>
                <span className="ml-auto font-bold text-amber-700">
                  Current payable: {currency(selectedVendor.balance)}
                </span>
              </div>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h3 className="section-title">Stock lines</h3>
                <p className="mt-1 text-xs text-ink-400">Batch and expiry are required for every medicine</p>
              </div>
              <button onClick={addRow} className="btn-outline px-3 py-2 text-[12px]">
                <Plus size={14} /> Add line
              </button>
            </div>

            <div className="space-y-3 p-4 sm:p-5">
              {rows.map((row, index) => {
                const product = products.find((item) => item.id === Number(row.productId));
                const lineTotal = Number(row.quantity || 0) * Number(row.cost_price || 0);
                return (
                  <div key={row.key} className="rounded-2xl border border-ink-200/80 bg-ink-50/30 p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-400">
                        Line {String(index + 1).padStart(2, "0")}
                      </span>
                      <button
                        onClick={() => removeRow(row.key)}
                        className="rounded-md p-1 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        disabled={rows.length === 1}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-4">
                        <span className="label">Medicine</span>
                        <select className="input py-2 text-[12px]" value={row.productId} onChange={(event) => updateRow(row.key, "productId", event.target.value)}>
                          <option value="">Select medicine</option>
                          {products.map((item) => (
                            <option key={item.id} value={item.id}>{item.name} · {item.company_name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="label">Batch no</span>
                        <input className="input py-2 font-mono text-[12px]" value={row.batch_no} onChange={(event) => updateRow(row.key, "batch_no", event.target.value)} placeholder="PB-2026-001" />
                      </div>
                      <div className="sm:col-span-2">
                        <span className="label">Expiry</span>
                        <input type="date" className="input py-2 text-[12px]" value={row.expiry} onChange={(event) => updateRow(row.key, "expiry", event.target.value)} />
                      </div>
                      <div className="sm:col-span-1">
                        <span className="label">Qty</span>
                        <input type="number" min="1" className="input py-2 text-[12px]" value={row.quantity} onChange={(event) => updateRow(row.key, "quantity", event.target.value)} placeholder="0" />
                      </div>
                      <div className="sm:col-span-1">
                        <span className="label">Cost</span>
                        <input type="number" className="input py-2 text-[12px]" value={row.cost_price} onChange={(event) => updateRow(row.key, "cost_price", event.target.value)} placeholder="0" />
                      </div>
                      <div className="flex flex-col justify-end sm:col-span-2">
                        <span className="label">Line total</span>
                        <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-right font-mono text-[12px] font-bold text-ink-900">
                          {currency(lineTotal)}
                        </div>
                      </div>
                    </div>
                    {product && (
                      <p className="mt-2 text-[10px] text-ink-400">
                        Current stock: <span className="font-bold text-ink-600">{product.total_stock}</span> · purchase rate {currency(product.purchase_rate)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="xl:sticky xl:top-[88px] xl:self-start">
          <div className="card p-5">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <PackagePlus size={17} />
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-ink-950">Purchase summary</h3>
                <p className="text-[11px] text-ink-400">{validRows.length} stock lines</p>
              </div>
            </div>

            <div className="space-y-2 text-[12px]">
              <div className="flex justify-between text-ink-500">
                <span>Subtotal</span>
                <span className="font-semibold text-ink-800">{currency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-ink-500">
                <span>Discount</span>
                <input type="number" min="0" value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="0" className="w-24 rounded-lg border border-ink-200 px-2 py-1 text-right text-[12px] font-semibold focus:border-brand-500 focus:outline-none" />
              </div>
              <div className="my-2 border-t border-dashed border-ink-200" />
              <div className="flex items-end justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">Total</span>
                <span className="font-display text-xl font-bold text-ink-950">{currency(total)}</span>
              </div>
              <div className="flex items-center justify-between pt-1 text-ink-500">
                <span>Paid now</span>
                <input type="number" min="0" value={paid} onChange={(event) => setPaid(event.target.value)} placeholder={String(Math.round(total))} className="w-24 rounded-lg border border-ink-200 px-2 py-1 text-right text-[12px] font-semibold focus:border-brand-500 focus:outline-none" />
              </div>
              <div className="flex justify-between rounded-xl bg-amber-50 px-3 py-2 text-amber-800">
                <span className="font-semibold">Vendor balance</span>
                <span className="font-bold">{currency(balance)}</span>
              </div>
            </div>

            <Field label="Notes" className="mt-4">
              <input className="input py-2 text-[12px]" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional reference / remarks" />
            </Field>

            <button onClick={savePurchase} disabled={saving} className="btn-primary mt-4 w-full py-3 text-[13px]">
              <Truck size={16} /> {saving ? "Saving purchase…" : "Save purchase"}
            </button>
            <p className="mt-2 text-center text-[10px] text-ink-400">
              Stock will be added to the selected batches and expiry alerts refreshed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
