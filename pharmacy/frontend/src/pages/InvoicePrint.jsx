import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Printer, ReceiptText, Share2, X } from "lucide-react";
import { endpoints } from "../lib/api";
import { currency, shortDate, tierLabel } from "../lib/format";
import Badge from "../components/Badge";
import { ErrorBlock, LoadingBlock } from "../components/UI";
import { useToast } from "../components/Toast";

const METHOD_LABEL = {
  cash: "Cash",
  card: "Card",
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
  bank: "Bank transfer",
  credit: "Credit / Udhaar",
};

function InvoiceSheet({ sale, settings, size }) {
  const thermal = size === "thermal";
  return (
    <div
      className={`print-sheet mx-auto bg-white text-ink-900 ${
        thermal
          ? "print-thermal w-[340px] rounded-xl border border-ink-200 p-4 text-[11px]"
          : "print-a4 w-full max-w-[820px] rounded-2xl border border-ink-200 p-7 shadow-card sm:p-10"
      }`}
    >
      <div className={`flex items-start justify-between gap-3 ${thermal ? "pb-3" : "border-b border-ink-200 pb-6"}`}>
        <div className="flex items-start gap-3">
          <div className={`flex items-center justify-center rounded-xl bg-brand-900 text-white ${thermal ? "h-9 w-9" : "h-12 w-12"}`}>
            <span className="relative flex items-center justify-center">
              <span className={`absolute rounded-full bg-white ${thermal ? "h-4 w-1" : "h-6 w-1.5"}`} />
              <span className={`absolute rounded-full bg-white ${thermal ? "h-1 w-4" : "h-1.5 w-6"}`} />
            </span>
          </div>
          <div>
            <h1 className={`font-display font-bold tracking-tight text-ink-950 ${thermal ? "text-base" : "text-2xl"}`}>
              {settings?.store_name || "Al-Shifa Pharmacy"}
            </h1>
            <p className={`font-semibold text-brand-700 ${thermal ? "text-[9px]" : "text-[11px]"}`}>
              {settings?.tagline || "Trusted Healthcare"}
            </p>
            {!thermal && (
              <>
                <p className="mt-1 text-[11px] text-ink-500">{settings?.address}</p>
                <p className="text-[11px] text-ink-500">{settings?.phone}</p>
                <p className="text-[11px] text-ink-400">License: {settings?.license_no}</p>
              </>
            )}
          </div>
        </div>
        <div className={`text-right ${thermal ? "text-[9px]" : "text-[11px]"}`}>
          <p className="font-display text-sm font-bold uppercase tracking-[0.12em] text-ink-400">Invoice</p>
          <p className={`mt-1 font-mono font-bold text-ink-950 ${thermal ? "text-xs" : "text-sm"}`}>{sale.invoice_no}</p>
          <p className="mt-1 text-ink-500">{shortDate(sale.date)}</p>
          <div className="mt-1.5">
            <Badge tone={sale.status === "paid" ? "green" : sale.status === "partial" ? "amber" : "red"}>
              {sale.status_label || sale.status}
            </Badge>
          </div>
        </div>
      </div>

      <div className={`grid gap-4 ${thermal ? "py-3" : "grid-cols-2 gap-6 border-b border-dashed border-ink-200 py-5"}`}>
        <div>
          <p className={`font-bold uppercase tracking-wider text-ink-400 ${thermal ? "text-[8px]" : "text-[9px]"}`}>
            Billed to
          </p>
          <p className={`mt-1 font-bold text-ink-950 ${thermal ? "text-[11px]" : "text-sm"}`}>
            {sale.customer_name || "Walk-in customer"}
          </p>
          {sale.customer_phone && <p className="text-ink-500">{sale.customer_phone}</p>}
          <p className="text-ink-400">{tierLabel(sale.customer_tier || "retail")} rate</p>
        </div>
        <div className={thermal ? "" : "text-right"}>
          <p className={`font-bold uppercase tracking-wider text-ink-400 ${thermal ? "text-[8px]" : "text-[9px]"}`}>
            Payment
          </p>
          <p className="mt-1 font-semibold text-ink-800">{METHOD_LABEL[sale.payment_method] || sale.payment_method}</p>
          <p className="text-ink-500">Cashier: {sale.cashier_name || "Counter"}</p>
          {!thermal && <p className="text-ink-400">Generated: {new Date(sale.created_at).toLocaleString("en-GB")}</p>}
        </div>
      </div>

      <div className={`${thermal ? "py-2" : "py-5"}`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={`border-b border-ink-200 ${thermal ? "text-[8px]" : "text-[9px]"} font-bold uppercase tracking-wider text-ink-500`}>
              <th className="pb-2 pr-1">Item</th>
              <th className="pb-2 text-center">Qty</th>
              <th className="pb-2 text-right">Rate</th>
              <th className="pb-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {sale.items?.map((item) => (
              <tr key={item.id} className="border-b border-ink-100/80 align-top">
                <td className={`py-2.5 pr-2 ${thermal ? "text-[10px]" : "text-[12px]"}`}>
                  <p className="font-bold text-ink-900">{item.product_name}</p>
                  <p className="text-[9px] text-ink-400">
                    {item.company_name} · Batch {item.batch_no} · Exp {shortDate(item.expiry)}
                  </p>
                </td>
                <td className="py-2.5 text-center font-mono text-[11px]">{item.quantity}</td>
                <td className="py-2.5 text-right font-mono text-[11px]">{currency(item.unit_price, 2)}</td>
                <td className="py-2.5 text-right font-mono text-[11px] font-bold">{currency(item.line_total, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`ml-auto ${thermal ? "w-full" : "w-full max-w-[320px]"}`}>
        <div className="space-y-1.5 text-[12px]">
          <div className="flex justify-between text-ink-500">
            <span>Subtotal</span>
            <span className="font-semibold text-ink-800">{currency(sale.subtotal, 2)}</span>
          </div>
          {Number(sale.discount) > 0 && (
            <div className="flex justify-between text-ink-500">
              <span>Discount</span>
              <span className="font-semibold text-ink-800">− {currency(sale.discount, 2)}</span>
            </div>
          )}
          <div className="flex justify-between text-ink-500">
            <span>GST ({sale.tax_rate}%)</span>
            <span className="font-semibold text-ink-800">{currency(sale.tax, 2)}</span>
          </div>
          <div className="flex justify-between border-t border-ink-200 pt-2">
            <span className="font-bold uppercase tracking-wider text-ink-500">Total</span>
            <span className={`font-display font-bold text-ink-950 ${thermal ? "text-base" : "text-xl"}`}>
              {currency(sale.total, 2)}
            </span>
          </div>
          <div className="flex justify-between text-ink-500">
            <span>Paid</span>
            <span className="font-semibold text-ink-800">{currency(sale.paid, 2)}</span>
          </div>
          {Number(sale.change) > 0 && (
            <div className="flex justify-between text-ink-500">
              <span>Change</span>
              <span className="font-semibold text-ink-800">{currency(sale.change, 2)}</span>
            </div>
          )}
          {Number(sale.balance) > 0 && (
            <div className="flex justify-between rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
              <span className="font-bold">Balance (udhaar)</span>
              <span className="font-bold">{currency(sale.balance, 2)}</span>
            </div>
          )}
        </div>
      </div>

      <div className={`mt-5 border-t border-dashed border-ink-200 pt-3 text-center ${thermal ? "text-[8px]" : "text-[10px]"} text-ink-400`}>
        <p>{settings?.footer_note}</p>
        <p className={`mt-1 font-semibold uppercase tracking-[0.12em] text-ink-500 ${thermal ? "text-[8px]" : "text-[9px]"}`}>
          Thank you for choosing {settings?.store_name || "Al-Shifa Pharmacy"}
        </p>
      </div>
    </div>
  );
}

export default function InvoicePrint() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const isNew = params.get("new") === "1";
  const [showNew, setShowNew] = useState(isNew);
  const toast = useToast();
  const saleQuery = useQuery({ queryKey: ["sale", id], queryFn: () => endpoints.sale(id) });
  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: endpoints.settings });
  const [size, setSize] = useState("a4");

  async function shareInvoice() {
    if (!saleQuery.data) return;
    const url = window.location.href;
    const title = `${saleQuery.data.invoice_no} · ${settingsQuery.data?.store_name || "Al-Shifa Pharmacy"}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `Invoice ${saleQuery.data.invoice_no}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Invoice link copied to clipboard.");
      }
    } catch {
      // User cancelled the share sheet.
    }
  }

  if (saleQuery.isLoading) return <div className="bg-white"><LoadingBlock label="Opening invoice…" /></div>;
  if (saleQuery.error) return <div className="bg-white"><ErrorBlock error={saleQuery.error} onRetry={saleQuery.refetch} /></div>;

  return (
    <div className="min-h-screen bg-ink-100/70">
      <div className="no-print sticky top-0 z-20 border-b border-ink-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <Link to="/sales" className="btn-ghost px-2.5">
            <ArrowLeft size={16} /> Invoices
          </Link>
          <div className="mx-2 hidden h-6 w-px bg-ink-200 sm:block" />
          <div className="flex items-center gap-1 rounded-xl bg-ink-100 p-1">
            <button
              onClick={() => setSize("a4")}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${size === "a4" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}
            >
              A4
            </button>
            <button
              onClick={() => setSize("thermal")}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${size === "thermal" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}
            >
              80mm thermal
            </button>
          </div>
          <span className="ml-auto hidden text-[11px] font-semibold text-ink-400 sm:block">
            {saleQuery.data.invoice_no} · {currency(saleQuery.data.total, 2)}
          </span>
          <button onClick={shareInvoice} className="btn-outline hidden sm:inline-flex">
            <Share2 size={15} /> Share
          </button>
          <button onClick={() => window.print()} className="btn-primary">
            <Printer size={15} /> Print invoice
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6">
        {showNew && (
          <div className="no-print mx-auto mb-5 flex max-w-[820px] items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
            <CheckCircle2 size={18} className="text-brand-600" />
            <div className="flex-1">
              <p className="text-[13px] font-bold text-brand-900">Invoice generated successfully</p>
              <p className="text-[11px] text-brand-700/70">Stock, batch and customer khata are already updated. Print or share it with the customer.</p>
            </div>
            <Link to="/sales/new" className="hidden text-[11px] font-bold text-brand-700 hover:underline sm:block">
              New sale
            </Link>
            <button onClick={() => setShowNew(false)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-100">
              <X size={14} />
            </button>
          </div>
        )}

        <InvoiceSheet sale={saleQuery.data} settings={settingsQuery.data} size={size} />

        <div className="no-print mx-auto mt-5 flex max-w-[820px] flex-wrap items-center justify-between gap-2 text-[11px] text-ink-400">
          <span className="flex items-center gap-1.5">
            <ReceiptText size={13} /> Demo invoice · no fiscal integration
          </span>
          <Link to="/sales/new" className="font-bold text-brand-700 hover:underline">Create another sale</Link>
        </div>
      </div>
    </div>
  );
}
