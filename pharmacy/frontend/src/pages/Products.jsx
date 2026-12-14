import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  Building2,
  CircleDollarSign,
  Pencil,
  Pill,
  Plus,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import { endpoints } from "../lib/api";
import { currency } from "../lib/format";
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

const EMPTY_FORM = {
  name: "",
  generic_name: "",
  company: "",
  category: "",
  subcategory: "",
  strength: "",
  pack_size: "",
  unit: "Tablet",
  barcode: "",
  purchase_rate: "",
  mrp: "",
  retail_price: "",
  technician_price: "",
  wholesale_price: "",
  reorder_level: 20,
  rack: "",
  prescription_required: false,
  is_active: true,
};

function stockMeta(product) {
  if (!product.total_stock) return { label: "Out of stock", tone: "red" };
  if (product.is_low_stock) return { label: "Low stock", tone: "amber" };
  return { label: "In stock", tone: "green" };
}

export default function Products() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("all");
  const [category, setCategory] = useState("all");
  const [lowOnly, setLowOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: () => endpoints.products({ active: "all" }),
  });
  const metaQuery = useQuery({ queryKey: ["meta"], queryFn: endpoints.meta });

  const products = productsQuery.data || [];
  const meta = metaQuery.data;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      if (company !== "all" && String(product.company) !== String(company)) return false;
      if (category !== "all" && String(product.category) !== String(category)) return false;
      if (lowOnly && !product.is_low_stock) return false;
      if (!term) return true;
      return `${product.name} ${product.generic_name} ${product.company_name} ${product.barcode}`
        .toLowerCase()
        .includes(term);
    });
  }, [products, search, company, category, lowOnly]);

  const stats = useMemo(() => {
    const active = products.filter((product) => product.is_active);
    const value = products.reduce((total, product) => total + Number(product.stock_value || 0), 0);
    return {
      total: active.length,
      value,
      low: active.filter((product) => product.is_low_stock).length,
      companies: new Set(active.map((product) => product.company)).size,
    };
  }, [products]);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditing(product);
    setForm({
      name: product.name,
      generic_name: product.generic_name,
      company: product.company,
      category: product.category,
      subcategory: product.subcategory || "",
      strength: product.strength,
      pack_size: product.pack_size,
      unit: product.unit,
      barcode: product.barcode,
      purchase_rate: product.purchase_rate,
      mrp: product.mrp,
      retail_price: product.retail_price,
      technician_price: product.technician_price,
      wholesale_price: product.wholesale_price,
      reorder_level: product.reorder_level,
      rack: product.rack,
      prescription_required: product.prescription_required,
      is_active: product.is_active,
    });
    setModalOpen(true);
  }

  function updateField(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "category") next.subcategory = "";
      return next;
    });
  }

  async function saveProduct() {
    if (!form.name.trim() || !form.company || !form.category) {
      toast.error("Medicine name, company aur category zaroori hain.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        company: Number(form.company),
        category: Number(form.category),
        subcategory: form.subcategory ? Number(form.subcategory) : null,
        reorder_level: Number(form.reorder_level || 0),
      };
      if (editing) {
        await endpoints.updateProduct(editing.id, payload);
        toast.success(`${form.name} updated.`);
      } else {
        await endpoints.createProduct(payload);
        toast.success(`${form.name} added to catalogue.`);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["pos-products"] }),
        queryClient.invalidateQueries({ queryKey: ["meta"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setModalOpen(false);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (productsQuery.isLoading || metaQuery.isLoading) return <LoadingBlock label="Loading catalogue…" />;
  if (productsQuery.error) return <ErrorBlock error={productsQuery.error} onRetry={productsQuery.refetch} />;

  const categories = meta?.categories || [];
  const selectedCategory = categories.find((item) => String(item.id) === String(form.category));
  const subcategories = selectedCategory?.subcategories || [];

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Medicines"
        subtitle="Medicine catalogue with company, category, pack and price tiers."
      >
        <button onClick={openAdd} className="btn-primary">
          <Plus size={16} /> Add medicine
        </button>
      </PageHeader>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active medicines" value={stats.total} icon={Pill} hint="Across the shop" />
        <StatCard label="Stock value" value={currency(stats.value)} icon={CircleDollarSign} tone="blue" hint="At purchase cost" />
        <StatCard label="Low stock" value={stats.low} icon={TriangleAlert} tone="amber" hint="At or below reorder" />
        <StatCard label="Companies" value={stats.companies} icon={Building2} tone="violet" hint="Manufacturers" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-ink-100 p-4">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search medicine, salt, barcode…"
            className="min-w-[240px] flex-1"
          />
          <select value={company} onChange={(event) => setCompany(event.target.value)} className="input w-auto min-w-[150px] py-2.5 text-[12px]">
            <option value="all">All companies</option>
            {meta?.companies?.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="input w-auto min-w-[130px] py-2.5 text-[12px]">
            <option value="all">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <button
            onClick={() => setLowOnly((current) => !current)}
            className={`btn px-3 py-2.5 text-[12px] ${lowOnly ? "bg-amber-100 text-amber-800" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
          >
            <SlidersHorizontal size={14} /> Low stock
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th className="th">Medicine</th>
                <th className="th">Company</th>
                <th className="th">Category</th>
                <th className="th">Pack</th>
                <th className="th text-right">Stock</th>
                <th className="th text-right">Retail</th>
                <th className="th text-right">Technician</th>
                <th className="th">Status</th>
                <th className="th text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => {
                const stock = stockMeta(product);
                return (
                  <tr key={product.id} className="transition hover:bg-ink-50/60">
                    <td className="td">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                          <CategoryIcon name={product.category_name} size={15} />
                        </div>
                        <div>
                          <p className="flex items-center gap-1.5 text-[13px] font-bold text-ink-900">
                            {product.name}
                            {product.prescription_required && (
                              <span className="rounded bg-rose-50 px-1 py-0.5 text-[8px] font-bold uppercase text-rose-600">Rx</span>
                            )}
                          </p>
                          <p className="text-[10px] text-ink-400">{product.generic_name || product.strength}</p>
                        </div>
                      </div>
                    </td>
                    <td className="td text-[12px]">{product.company_name}</td>
                    <td className="td">
                      <p className="text-[12px] font-semibold text-ink-800">{product.category_name}</p>
                      <p className="text-[10px] text-ink-400">{product.subcategory_name || "—"}</p>
                    </td>
                    <td className="td text-[11px] text-ink-500">
                      {product.pack_size || "—"}
                      <p className="text-[10px] text-ink-400">{product.unit}</p>
                    </td>
                    <td className="td text-right">
                      <span className="font-mono text-[12px] font-bold text-ink-900">{product.total_stock}</span>
                      <p className="text-[9px] text-ink-400">reorder {product.reorder_level}</p>
                    </td>
                    <td className="td text-right text-[12px] font-semibold">{currency(product.retail_price)}</td>
                    <td className="td text-right text-[12px] font-semibold text-violet-700">{currency(product.technician_price)}</td>
                    <td className="td"><Badge tone={stock.tone}>{stock.label}</Badge></td>
                    <td className="td text-right">
                      <button onClick={() => openEdit(product)} className="rounded-lg p-2 text-ink-400 transition hover:bg-brand-50 hover:text-brand-700">
                        <Pencil size={14} />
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
            title="No medicines match"
            description="Try a different search or clear the filters."
            action={
              <button onClick={() => { setSearch(""); setCompany("all"); setCategory("all"); setLowOnly(false); }} className="btn-outline">
                Clear filters
              </button>
            }
          />
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit medicine" : "Add medicine"}
        description="Catalogue details, pack information and the three price tiers."
        size="lg"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-outline">Cancel</button>
            <button onClick={saveProduct} disabled={saving} className="btn-primary">
              {saving ? "Saving…" : editing ? "Save changes" : "Add medicine"}
            </button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Medicine name" className="sm:col-span-2">
            <input className="input" value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="e.g. Panadol 500mg" />
          </Field>
          <Field label="Salt / generic">
            <input className="input" value={form.generic_name} onChange={(event) => updateField("generic_name", event.target.value)} placeholder="Paracetamol" />
          </Field>
          <Field label="Barcode">
            <input className="input font-mono" value={form.barcode} onChange={(event) => updateField("barcode", event.target.value)} placeholder="8901000001" />
          </Field>
          <Field label="Company">
            <select className="input" value={form.company} onChange={(event) => updateField("company", event.target.value)}>
              <option value="">Select company</option>
              {meta?.companies?.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Category">
            <select className="input" value={form.category} onChange={(event) => updateField("category", event.target.value)}>
              <option value="">Select category</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Sub-category">
            <select className="input" value={form.subcategory} onChange={(event) => updateField("subcategory", event.target.value)} disabled={!subcategories.length}>
              <option value="">Select sub-category</option>
              {subcategories.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Strength">
            <input className="input" value={form.strength} onChange={(event) => updateField("strength", event.target.value)} placeholder="500mg" />
          </Field>
          <Field label="Pack size">
            <input className="input" value={form.pack_size} onChange={(event) => updateField("pack_size", event.target.value)} placeholder="10 x 10" />
          </Field>
          <Field label="Unit">
            <select className="input" value={form.unit} onChange={(event) => updateField("unit", event.target.value)}>
              {["Tablet", "Capsule", "Strip", "Bottle", "Sachet", "Injection", "Cream", "Inhaler"].map((unit) => (
                <option key={unit} value={unit}>{unit}</option>
              ))}
            </select>
          </Field>
          <Field label="Rack / shelf">
            <input className="input" value={form.rack} onChange={(event) => updateField("rack", event.target.value)} placeholder="A-01" />
          </Field>
          <Field label="Reorder level">
            <input type="number" className="input" value={form.reorder_level} onChange={(event) => updateField("reorder_level", event.target.value)} />
          </Field>

          <div className="sm:col-span-2">
            <p className="mb-2 mt-1 text-[11px] font-semibold text-ink-500">Pricing</p>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Purchase rate">
                <input type="number" className="input" value={form.purchase_rate} onChange={(event) => updateField("purchase_rate", event.target.value)} />
              </Field>
              <Field label="MRP">
                <input type="number" className="input" value={form.mrp} onChange={(event) => updateField("mrp", event.target.value)} />
              </Field>
              <Field label="Retail price">
                <input type="number" className="input" value={form.retail_price} onChange={(event) => updateField("retail_price", event.target.value)} />
              </Field>
              <Field label="Technician price">
                <input type="number" className="input" value={form.technician_price} onChange={(event) => updateField("technician_price", event.target.value)} />
              </Field>
              <Field label="Wholesale price" className="sm:col-span-2">
                <input type="number" className="input" value={form.wholesale_price} onChange={(event) => updateField("wholesale_price", event.target.value)} />
              </Field>
              <label className="flex items-center gap-2 sm:col-span-2">
                <input type="checkbox" checked={form.prescription_required} onChange={(event) => updateField("prescription_required", event.target.checked)} className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500" />
                <span className="text-sm font-medium text-ink-700">Prescription required</span>
              </label>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
