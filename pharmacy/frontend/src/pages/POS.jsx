import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Banknote,
  Check,
  ChevronDown,
  CreditCard,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  ScanBarcode,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { endpoints } from "../lib/api";
import { currency, shortDate, tierLabel, todayISO } from "../lib/format";
import CategoryIcon from "../lib/CategoryIcon";
import Badge from "../components/Badge";
import { useToast } from "../components/Toast";
import { Avatar, LoadingBlock, PageHeader } from "../components/UI";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "card", label: "Card", icon: CreditCard },
  { value: "easypaisa", label: "Easypaisa", icon: Smartphone },
  { value: "jazzcash", label: "JazzCash", icon: Wallet },
  { value: "credit", label: "Credit", icon: AlertCircle },
];

function priceFor(product, tier) {
  if (tier === "technician" && Number(product.technician_price)) return Number(product.technician_price);
  if (tier === "wholesale" && Number(product.wholesale_price)) return Number(product.wholesale_price);
  return Number(product.retail_price || product.mrp || 0);
}

function CustomerPicker({ customers, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef(null);
  const selected = customers.find((customer) => customer.id === value);

  useEffect(() => {
    const onClick = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const filtered = customers.filter((customer) =>
    `${customer.name} ${customer.phone}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center gap-3 rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-left transition hover:border-ink-300"
      >
        {selected ? (
          <Avatar name={selected.name} size="sm" />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-100 text-ink-500">
            <UserRound size={15} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-ink-900">
            {selected ? selected.name : "Walk-in customer"}
          </p>
          <p className="truncate text-[11px] text-ink-400">
            {selected
              ? `${selected.phone || "No phone"} · ${tierLabel(selected.price_tier)} rate`
              : "Retail rate · no khata"}
          </p>
        </div>
        {selected ? (
          <Badge tone={selected.party_type === "technician" ? "purple" : selected.price_tier === "wholesale" ? "blue" : "green"}>
            {tierLabel(selected.price_tier)}
          </Badge>
        ) : (
          <ChevronDown size={16} className="text-ink-400" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-lift">
          <div className="border-b border-ink-100 p-2.5">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search customer or technician…"
              className="input py-2 text-[13px]"
            />
          </div>
          <div className="max-h-64 overflow-y-auto p-1.5">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
                setQuery("");
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-ink-50"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink-100 text-ink-500">
                <UserRound size={14} />
              </span>
              <span className="text-[13px] font-semibold text-ink-800">Walk-in customer</span>
              <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-ink-400">
                Retail
              </span>
            </button>
            {filtered.map((customer) => (
              <button
                key={customer.id}
                type="button"
                onClick={() => {
                  onChange(customer.id);
                  setOpen(false);
                  setQuery("");
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-ink-50"
              >
                <Avatar name={customer.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-ink-800">
                    {customer.name}
                  </span>
                  <span className="block truncate text-[10px] text-ink-400">
                    {customer.phone || "No phone"}
                  </span>
                </span>
                <Badge
                  tone={
                    customer.party_type === "technician"
                      ? "purple"
                      : customer.price_tier === "wholesale"
                      ? "blue"
                      : "green"
                  }
                >
                  {tierLabel(customer.price_tier)}
                </Badge>
                {customer.id === value && <Check size={15} className="text-brand-600" />}
              </button>
            ))}
            {!filtered.length && (
              <p className="px-3 py-5 text-center text-xs text-ink-400">No match found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function POS() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [customerId, setCustomerId] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cart, setCart] = useState([]);
  const [invoiceDiscount, setInvoiceDiscount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountPaid, setAmountPaid] = useState("");
  const [notes, setNotes] = useState("");
  const [cashierId, setCashierId] = useState("");
  const [saving, setSaving] = useState(false);

  const settingsQuery = useQuery({ queryKey: ["settings"], queryFn: endpoints.settings });
  const customersQuery = useQuery({
    queryKey: ["pos-customers"],
    queryFn: () => endpoints.parties({ type: "customer" }),
  });
  const techniciansQuery = useQuery({
    queryKey: ["pos-technicians"],
    queryFn: () => endpoints.parties({ type: "technician" }),
  });
  const productsQuery = useQuery({
    queryKey: ["pos-products"],
    queryFn: () => endpoints.products({ active: "true" }),
  });
  const batchesQuery = useQuery({
    queryKey: ["pos-batches"],
    queryFn: () => endpoints.batches({ in_stock: "true" }),
  });
  const staffQuery = useQuery({
    queryKey: ["pos-staff"],
    queryFn: () => endpoints.parties({ type: "staff" }),
  });

  const settings = settingsQuery.data;
  const customers = useMemo(
    () => [...(customersQuery.data || []), ...(techniciansQuery.data || [])],
    [customersQuery.data, techniciansQuery.data]
  );
  const products = productsQuery.data || [];
  const staff = staffQuery.data || [];
  const selectedCustomer = customers.find((customer) => customer.id === Number(customerId));
  const tier = selectedCustomer?.price_tier || "retail";
  const taxRate = Number(settings?.tax_rate || 0);

  useEffect(() => {
    if (!cashierId && staff.length) {
      const cashier = staff.find((member) => /cashier/i.test(member.role)) || staff[0];
      setCashierId(String(cashier.id));
    }
  }, [staff, cashierId]);

  const batchesByProduct = useMemo(() => {
    const today = todayISO();
    const map = {};
    for (const batch of batchesQuery.data || []) {
      if (batch.quantity <= 0 || batch.expiry < today) continue;
      if (!map[batch.product_id]) map[batch.product_id] = [];
      map[batch.product_id].push(batch);
    }
    Object.values(map).forEach((list) => list.sort((a, b) => a.expiry.localeCompare(b.expiry)));
    return map;
  }, [batchesQuery.data]);

  useEffect(() => {
    setCart((current) =>
      current.map((item) => ({ ...item, unit_price: priceFor(item.product, tier) }))
    );
  }, [tier]);

  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category_name))].sort(),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const term = productQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter !== "all" && product.category_name !== categoryFilter) return false;
      if (!term) return true;
      return `${product.name} ${product.generic_name} ${product.company_name} ${product.barcode}`
        .toLowerCase()
        .includes(term);
    });
  }, [products, productQuery, categoryFilter]);

  const getStock = (product) =>
    (batchesByProduct[product.id] || []).reduce((total, batch) => total + batch.quantity, 0);

  function addProduct(product) {
    const batches = batchesByProduct[product.id] || [];
    if (!batches.length) {
      toast.error(`${product.name} ka koi valid batch available nahi hai.`);
      return;
    }
    setCart((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= existing.batch.quantity) {
          toast.error(`Batch ${existing.batch.batch_no} me sirf ${existing.batch.quantity} units hain.`);
          return current;
        }
        return current.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...current,
        {
          product,
          batch: batches[0],
          quantity: 1,
          unit_price: priceFor(product, tier),
        },
      ];
    });
  }

  function changeQty(productId, delta) {
    setCart((current) =>
      current
        .map((item) => {
          if (item.product.id !== productId) return item;
          const quantity = item.quantity + delta;
          if (quantity > item.batch.quantity) {
            toast.error(`Batch ${item.batch.batch_no} me sirf ${item.batch.quantity} units hain.`);
            return item;
          }
          return { ...item, quantity };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(productId) {
    setCart((current) => current.filter((item) => item.product.id !== productId));
  }

  const subtotal = cart.reduce((total, item) => total + item.quantity * item.unit_price, 0);
  const discount = Math.min(Number(invoiceDiscount || 0), subtotal);
  const taxable = Math.max(subtotal - discount, 0);
  const tax = (taxable * taxRate) / 100;
  const total = taxable + tax;
  const effectivePaid =
    paymentMethod === "credit"
      ? Number(amountPaid || 0)
      : amountPaid === ""
      ? total
      : Number(amountPaid || 0);
  const change = Math.max(effectivePaid - total, 0);
  const balance = Math.max(total - effectivePaid, 0);

  function resetBill() {
    setCart([]);
    setInvoiceDiscount("");
    setAmountPaid("");
    setPaymentMethod("cash");
    setNotes("");
    setProductQuery("");
  }

  async function saveSale() {
    if (!cart.length) {
      toast.error("Pehle koi medicine add karein.");
      return;
    }
    if (paymentMethod === "credit" && !selectedCustomer) {
      toast.error("Credit sale ke liye customer select karein.");
      return;
    }
    if (!selectedCustomer && paymentMethod !== "credit" && effectivePaid < total) {
      toast.error("Walk-in customer ke liye poora payment lena hoga.");
      return;
    }
    setSaving(true);
    try {
      const sale = await endpoints.createSale({
        customer_id: selectedCustomer?.id || null,
        cashier_id: cashierId ? Number(cashierId) : null,
        date: todayISO(),
        items: cart.map((item) => ({
          product_id: item.product.id,
          batch_id: item.batch.id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          discount: 0,
        })),
        discount,
        tax_rate: taxRate,
        payment_method: paymentMethod,
        paid: paymentMethod === "credit" ? Number(amountPaid || 0) : effectivePaid,
        notes,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["pos-batches"] }),
        queryClient.invalidateQueries({ queryKey: ["pos-products"] }),
        queryClient.invalidateQueries({ queryKey: ["sales"] }),
        queryClient.invalidateQueries({ queryKey: ["batches"] }),
      ]);
      toast.success(`${sale.invoice_no} generated — ${currency(sale.total)}`);
      resetBill();
      navigate(`/print/sale/${sale.id}?new=1`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (settingsQuery.isLoading || customersQuery.isLoading || productsQuery.isLoading || batchesQuery.isLoading) {
    return <LoadingBlock label="Opening the counter…" />;
  }

  const cashier = staff.find((member) => member.id === Number(cashierId));

  return (
    <div>
      <PageHeader
        eyebrow="Counter workspace"
        title="Point of sale"
        subtitle="Search medicine, select batch, take payment and print invoice."
      >
        <div className="flex items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span className="text-[11px] font-bold text-ink-500">Counter open</span>
          {cashier && <span className="text-[11px] text-ink-400">· {cashier.name}</span>}
        </div>
        <button onClick={resetBill} className="btn-outline">
          <RotateCcw size={15} /> Reset
        </button>
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4">
          <div className="card p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <span className="label">Billing to</span>
                <CustomerPicker
                  customers={customers}
                  value={customerId ? Number(customerId) : ""}
                  onChange={(id) => setCustomerId(id ? String(id) : "")}
                />
              </div>
              <div className="flex gap-2">
                {selectedCustomer && (
                  <div className="rounded-xl border border-brand-100 bg-brand-50/70 px-3.5 py-2 text-[11px]">
                    <p className="font-bold text-brand-800">Khata balance</p>
                    <p className="mt-0.5 font-display text-base font-bold text-brand-900">
                      {currency(selectedCustomer.balance)}
                    </p>
                  </div>
                )}
                <div className="rounded-xl border border-ink-200 bg-ink-50 px-3.5 py-2 text-[11px]">
                  <p className="font-bold text-ink-600">Rate list</p>
                  <p className="mt-0.5 font-display text-base font-bold text-ink-900">
                    {tierLabel(tier)}
                  </p>
                </div>
              </div>
            </div>
            {selectedCustomer?.party_type === "technician" && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-violet-100 bg-violet-50 px-3.5 py-2.5 text-[11px] font-semibold text-violet-700">
                <ShieldCheck size={14} />
                Technician pricing is active — every line below uses the technician rate.
              </div>
            )}
          </div>

          <div className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1">
                <ScanBarcode size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  autoFocus
                  value={productQuery}
                  onChange={(event) => setProductQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    const exact = filteredProducts.find(
                      (product) => product.barcode === productQuery.trim()
                    );
                    const match = exact || (filteredProducts.length === 1 ? filteredProducts[0] : null);
                    if (match) {
                      addProduct(match);
                      setProductQuery("");
                    }
                  }}
                  placeholder="Scan barcode or search medicine, salt, company…"
                  className="input py-3 pl-11 pr-10 text-[13px]"
                />
                {productQuery && (
                  <button
                    onClick={() => setProductQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-400 hover:bg-ink-100"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <span className="hidden text-[11px] font-semibold text-ink-400 sm:block">
                {filteredProducts.length} medicines
              </span>
            </div>

            <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => setCategoryFilter("all")}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                  categoryFilter === "all"
                    ? "bg-ink-950 text-white"
                    : "bg-ink-100 text-ink-500 hover:bg-ink-200"
                }`}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setCategoryFilter(category)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    categoryFilter === category
                      ? "bg-ink-950 text-white"
                      : "bg-ink-100 text-ink-500 hover:bg-ink-200"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="mt-4 grid max-h-[560px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const stock = getStock(product);
                const available = stock > 0;
                return (
                  <button
                    key={product.id}
                    onClick={() => addProduct(product)}
                    disabled={!available}
                    className="group flex flex-col rounded-2xl border border-ink-200/80 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-card disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                        <CategoryIcon name={product.category_name} size={11} className="text-brand-600" />
                        {product.company_name}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          stock > 40 ? "text-brand-600" : stock > 0 ? "text-amber-600" : "text-rose-500"
                        }`}
                      >
                        {available ? `${stock} in stock` : "Out of stock"}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-ink-900">{product.name}</p>
                        <p className="truncate text-[10px] text-ink-400">
                          {product.generic_name || product.category_name} · {product.strength}
                        </p>
                      </div>
                      {product.prescription_required && (
                        <span className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">
                          Rx
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-end justify-between">
                      <div>
                        <p className="text-[10px] font-medium text-ink-400">
                          {tierLabel(tier)} price
                        </p>
                        <p className="font-display text-[16px] font-bold text-ink-950">
                          {currency(priceFor(product, tier))}
                        </p>
                      </div>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink-100 text-ink-500 transition group-hover:bg-brand-600 group-hover:text-white">
                        <Plus size={14} />
                      </span>
                    </div>
                  </button>
                );
              })}
              {!filteredProducts.length && (
                <div className="col-span-full py-12 text-center text-sm text-ink-400">
                  No medicine matches “{productQuery}”.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="xl:sticky xl:top-[88px] xl:self-start">
          <div className="card flex max-h-[calc(100vh-120px)] flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-ink-950">Current bill</h3>
                <p className="text-[11px] text-ink-400">
                  {cart.length} line{cart.length === 1 ? "" : "s"} · draft
                </p>
              </div>
              {cart.length > 0 && (
                <button onClick={resetBill} className="text-[11px] font-bold text-ink-400 hover:text-rose-600">
                  Clear
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {!cart.length ? (
                <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink-100 text-ink-400">
                    <ScanBarcode size={22} />
                  </div>
                  <p className="text-sm font-semibold text-ink-700">Bill is empty</p>
                  <p className="max-w-[220px] text-[11px] text-ink-400">
                    Search or scan a medicine to add the first line.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {cart.map((item) => (
                    <div key={item.product.id} className="rounded-xl border border-ink-100 bg-ink-50/40 p-2.5">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-bold text-ink-900">{item.product.name}</p>
                          <p className="mt-0.5 text-[9px] font-medium text-ink-400">
                            Batch {item.batch.batch_no} · exp {shortDate(item.batch.expiry)}
                          </p>
                        </div>
                        <button
                          onClick={() => removeItem(item.product.id)}
                          className="rounded-md p-1 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-1 rounded-lg border border-ink-200 bg-white p-0.5">
                          <button
                            onClick={() => changeQty(item.product.id, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-ink-500 hover:bg-ink-100"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="w-7 text-center font-mono text-[12px] font-bold text-ink-900">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => changeQty(item.product.id, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-ink-500 hover:bg-ink-100"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <div className="text-right">
                          <p className="text-[12px] font-bold text-ink-900">
                            {currency(item.quantity * item.unit_price)}
                          </p>
                          <p className="text-[9px] text-ink-400">
                            {currency(item.unit_price)} / {item.product.unit}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-ink-100 bg-white px-5 py-4">
              <div className="space-y-1.5 text-[12px]">
                <div className="flex justify-between text-ink-500">
                  <span>Subtotal</span>
                  <span className="font-semibold text-ink-800">{currency(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-ink-500">
                  <span>Discount</span>
                  <div className="flex items-center gap-1">
                    <span className="text-ink-400">Rs</span>
                    <input
                      type="number"
                      min="0"
                      value={invoiceDiscount}
                      onChange={(event) => setInvoiceDiscount(event.target.value)}
                      placeholder="0"
                      className="w-20 rounded-lg border border-ink-200 px-2 py-1 text-right text-[12px] font-semibold text-ink-800 focus:border-brand-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex justify-between text-ink-500">
                  <span>GST ({taxRate}%)</span>
                  <span className="font-semibold text-ink-800">{currency(tax)}</span>
                </div>
                <div className="my-2 border-t border-dashed border-ink-200" />
                <div className="flex items-end justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
                    Total payable
                  </span>
                  <span className="font-display text-2xl font-bold text-ink-950">{currency(total)}</span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-1">
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const disabled = method.value === "credit" && !selectedCustomer;
                  return (
                    <button
                      key={method.value}
                      onClick={() => !disabled && setPaymentMethod(method.value)}
                      disabled={disabled}
                      className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[9px] font-bold transition ${
                        paymentMethod === method.value
                          ? "bg-brand-700 text-white shadow-sm"
                          : "bg-ink-100 text-ink-500 hover:bg-ink-200"
                      } disabled:cursor-not-allowed disabled:opacity-35`}
                    >
                      <Icon size={14} />
                      {method.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <span className="label">{paymentMethod === "credit" ? "Advance received" : "Amount received"}</span>
                  <input
                    type="number"
                    min="0"
                    value={amountPaid}
                    onChange={(event) => setAmountPaid(event.target.value)}
                    placeholder={paymentMethod === "credit" ? "0" : String(Math.round(total))}
                    className="input py-2 text-[13px]"
                  />
                </div>
                <div className="rounded-xl bg-ink-50 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">
                    {paymentMethod === "credit" ? "Balance (udhaar)" : "Change"}
                  </p>
                  <p className="mt-1 font-display text-base font-bold text-ink-950">
                    {currency(paymentMethod === "credit" ? balance : change)}
                  </p>
                </div>
              </div>

              <button
                onClick={saveSale}
                disabled={saving || !cart.length}
                className="btn-primary mt-3 w-full py-3 text-[13px]"
              >
                <Printer size={16} />
                {saving ? "Saving invoice…" : "Save & print invoice"}
              </button>
              <p className="mt-2 text-center text-[10px] text-ink-400">
                Stock, batch and khata update honge automatically.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
