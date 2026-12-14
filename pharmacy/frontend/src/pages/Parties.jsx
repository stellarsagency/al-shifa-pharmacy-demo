import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  BookOpen,
  Building2,
  HandCoins,
  MapPin,
  Phone,
  Plus,
  UserPlus,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { endpoints } from "../lib/api";
import { currency, dateTime, shortDate, tierLabel, todayISO } from "../lib/format";
import Badge from "../components/Badge";
import Modal from "../components/Modal";
import { useToast } from "../components/Toast";
import {
  Avatar,
  EmptyState,
  ErrorBlock,
  Field,
  LoadingBlock,
  PageHeader,
  SearchInput,
  StatCard,
} from "../components/UI";

const CONFIG = {
  customer: {
    type: "customer",
    eyebrow: "Relationships",
    title: "Customers",
    subtitle: "Customer accounts, khata balances and ledgers.",
    addLabel: "Add customer",
    outstandingLabel: "Customer receivables",
    paymentLabel: "Receive payment",
    paymentTitle: "Receive customer payment",
    showTier: true,
    canPay: true,
    icon: Users,
  },
  vendor: {
    type: "vendor",
    eyebrow: "Procurement",
    title: "Vendors",
    subtitle: "Distributor accounts, purchases and payables.",
    addLabel: "Add vendor",
    outstandingLabel: "Vendor payables",
    paymentLabel: "Pay vendor",
    paymentTitle: "Pay vendor",
    showTier: false,
    canPay: true,
    icon: Building2,
  },
  technician: {
    type: "technician",
    eyebrow: "Rate tiers",
    title: "Technicians",
    subtitle: "Technician accounts and technician-rate purchases.",
    addLabel: "Add technician",
    outstandingLabel: "Technician receivables",
    paymentLabel: "Receive payment",
    paymentTitle: "Receive technician payment",
    showTier: true,
    canPay: true,
    icon: Wrench,
  },
  staff: {
    type: "staff",
    eyebrow: "Team",
    title: "Staff",
    subtitle: "Store team roles and contact details.",
    addLabel: "Add staff",
    outstandingLabel: "Team members",
    paymentLabel: "",
    paymentTitle: "",
    showTier: false,
    canPay: false,
    icon: BadgeCheck,
  },
};

const EMPTY_FORM = {
  name: "",
  phone: "",
  email: "",
  address: "",
  company_name: "",
  ntn: "",
  price_tier: "retail",
  role: "",
  opening_balance: "",
  notes: "",
};

export default function Parties({ kind }) {
  const config = CONFIG[kind];
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [ledgerParty, setLedgerParty] = useState(null);
  const [paymentParty, setPaymentParty] = useState(null);
  const [payment, setPayment] = useState({ amount: "", method: "cash", note: "" });
  const [paying, setPaying] = useState(false);

  const partiesQuery = useQuery({
    queryKey: ["parties", kind],
    queryFn: () => endpoints.parties({ type: kind }),
  });
  const ledgerQuery = useQuery({
    queryKey: ["ledger", ledgerParty?.id],
    queryFn: () => endpoints.ledger(ledgerParty.id),
    enabled: Boolean(ledgerParty),
  });

  const parties = partiesQuery.data || [];
  const filtered = parties.filter((party) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return `${party.name} ${party.phone} ${party.company_name} ${party.role}`
      .toLowerCase()
      .includes(term);
  });

  const stats = useMemo(() => {
    const outstanding = parties
      .filter((party) => Number(party.balance) > 0)
      .reduce((total, party) => total + Number(party.balance), 0);
    return {
      total: parties.length,
      outstanding,
      withBalance: parties.filter((party) => Number(party.balance) > 0).length,
      retail: parties.filter((party) => party.price_tier === "retail").length,
      wholesale: parties.filter((party) => party.price_tier === "wholesale").length,
    };
  }, [parties]);

  function openAdd() {
    setForm({
      ...EMPTY_FORM,
      price_tier: kind === "technician" ? "technician" : "retail",
    });
    setAddOpen(true);
  }

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveParty() {
    if (!form.name.trim()) {
      toast.error("Name zaroori hai.");
      return;
    }
    setSaving(true);
    try {
      await endpoints.createParty({
        party_type: kind,
        name: form.name,
        phone: form.phone,
        email: form.email,
        address: form.address,
        company_name: form.company_name,
        ntn: form.ntn,
        price_tier: kind === "technician" ? "technician" : form.price_tier,
        role: form.role,
        opening_balance: Number(form.opening_balance || 0),
        notes: form.notes,
        is_active: true,
      });
      toast.success(`${form.name} added.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["parties", kind] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      setAddOpen(false);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  function openPayment(party) {
    setPayment({ amount: String(Math.round(Number(party.balance))), method: "cash", note: "" });
    setPaymentParty(party);
  }

  async function savePayment() {
    const amount = Number(payment.amount || 0);
    if (amount <= 0) {
      toast.error("Amount zero se zyada hona chahiye.");
      return;
    }
    setPaying(true);
    try {
      await endpoints.createPayment({
        party: paymentParty.id,
        amount,
        method: payment.method,
        date: todayISO(),
        note: payment.note || (kind === "vendor" ? "Vendor payment" : "Customer payment"),
      });
      toast.success(`${currency(amount)} recorded for ${paymentParty.name}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["parties", kind] }),
        queryClient.invalidateQueries({ queryKey: ["ledger", paymentParty.id] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ]);
      setPaymentParty(null);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setPaying(false);
    }
  }

  if (partiesQuery.isLoading) return <LoadingBlock label={`Loading ${config.title.toLowerCase()}…`} />;
  if (partiesQuery.error) return <ErrorBlock error={partiesQuery.error} onRetry={partiesQuery.refetch} />;

  const Icon = config.icon;

  return (
    <div>
      <PageHeader eyebrow={config.eyebrow} title={config.title} subtitle={config.subtitle}>
        <button onClick={openAdd} className="btn-primary">
          <UserPlus size={16} /> {config.addLabel}
        </button>
      </PageHeader>

      {kind === "technician" && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-violet-200/70 bg-violet-50 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
            <Wrench size={18} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-violet-900">Technician price list is active</p>
            <p className="text-[11px] text-violet-600/80">These partners automatically receive technician rates at the counter and keep a separate khata.</p>
          </div>
          <Badge tone="purple">{stats.total} technicians</Badge>
        </div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`Total ${config.title.toLowerCase()}`} value={stats.total} icon={Icon} hint="Active in demo" />
        {config.canPay ? (
          <>
            <StatCard label={config.outstandingLabel} value={currency(stats.outstanding)} icon={Wallet} tone="amber" hint="Outstanding balance" />
            <StatCard label="With balance" value={stats.withBalance} icon={HandCoins} tone="violet" hint="Need follow-up" />
            <StatCard
              label={kind === "vendor" ? "Distributors" : "Price mix"}
              value={kind === "vendor" ? stats.total : `${stats.retail}R / ${stats.wholesale}W`}
              icon={config.showTier ? Users : Building2}
              tone="blue"
              hint={kind === "vendor" ? "Supply partners" : "Retail / wholesale"}
            />
          </>
        ) : (
          <>
            <StatCard label="Owners" value={parties.filter((party) => /owner/i.test(party.role)).length} icon={BadgeCheck} tone="violet" hint="Admin access" />
            <StatCard label="Cashiers" value={parties.filter((party) => /cashier/i.test(party.role)).length} icon={Users} tone="blue" hint="Counter staff" />
            <StatCard label="Managers" value={parties.filter((party) => /manager/i.test(party.role)).length} icon={Building2} tone="amber" hint="Store operations" />
          </>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-4">
          <div>
            <h3 className="section-title">Directory</h3>
            <p className="mt-1 text-xs text-ink-400">{filtered.length} records</p>
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${config.title.toLowerCase()}…`} className="min-w-[240px] sm:max-w-xs" />
        </div>

        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th">Contact</th>
                <th className="th">{config.showTier ? "Rate tier" : kind === "vendor" ? "Company" : "Role"}</th>
                <th className="th">Location</th>
                {config.canPay && <th className="th text-right">Balance</th>}
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((party) => (
                <tr key={party.id} className="transition hover:bg-ink-50/60">
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <Avatar name={party.name} />
                      <div>
                        <p className="text-[13px] font-bold text-ink-900">{party.name}</p>
                        <p className="text-[10px] text-ink-400">
                          {party.company_name || party.notes || `Since ${shortDate(party.created_at?.slice(0, 10))}`}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="td">
                    <p className="flex items-center gap-1.5 text-[12px] text-ink-700">
                      <Phone size={11} className="text-ink-400" /> {party.phone || "—"}
                    </p>
                    {party.email && <p className="mt-0.5 text-[10px] text-ink-400">{party.email}</p>}
                  </td>
                  <td className="td">
                    {config.showTier ? (
                      <Badge tone={party.price_tier === "technician" ? "purple" : party.price_tier === "wholesale" ? "blue" : "green"}>
                        {tierLabel(party.price_tier)}
                      </Badge>
                    ) : kind === "vendor" ? (
                      <div>
                        <p className="text-[12px] font-semibold text-ink-800">{party.company_name || party.name}</p>
                        <p className="text-[10px] text-ink-400">NTN {party.ntn || "—"}</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-[12px] font-semibold text-ink-800">{party.role || "Team member"}</p>
                        <p className="text-[10px] text-ink-400">{party.is_active ? "Active" : "Disabled"}</p>
                      </div>
                    )}
                  </td>
                  <td className="td">
                    <p className="flex items-center gap-1.5 text-[11px] text-ink-500">
                      <MapPin size={11} className="text-ink-400" /> {party.address || "—"}
                    </p>
                  </td>
                  {config.canPay && (
                    <td className={`td text-right text-[13px] font-bold ${Number(party.balance) > 0 ? "text-amber-700" : "text-ink-400"}`}>
                      {currency(party.balance)}
                    </td>
                  )}
                  <td className="td">
                    <div className="flex justify-end gap-1">
                      {config.canPay && (
                        <>
                          <button onClick={() => setLedgerParty(party)} className="rounded-lg p-2 text-ink-400 transition hover:bg-brand-50 hover:text-brand-700" title="View ledger">
                            <BookOpen size={14} />
                          </button>
                          <button onClick={() => openPayment(party)} className="rounded-lg p-2 text-ink-400 transition hover:bg-brand-50 hover:text-brand-700" title={config.paymentLabel}>
                            <HandCoins size={14} />
                          </button>
                        </>
                      )}
                      {!config.canPay && (
                        <span className="pr-1 text-[11px] font-semibold text-ink-300">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <EmptyState title={`No ${config.title.toLowerCase()} found`} description="Try another search term or add a new record." />}
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={config.addLabel}
        description={config.subtitle}
        footer={
          <>
            <button onClick={() => setAddOpen(false)} className="btn-outline">Cancel</button>
            <button onClick={saveParty} disabled={saving} className="btn-primary">{saving ? "Saving…" : "Save"}</button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" className="sm:col-span-2">
            <input className="input" value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder={kind === "vendor" ? "Distributor name" : "Full name"} />
          </Field>
          <Field label="Phone">
            <input className="input" value={form.phone} onChange={(event) => updateField("phone", event.target.value)} placeholder="0300-1234567" />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} placeholder="name@example.com" />
          </Field>
          {kind === "vendor" && (
            <>
              <Field label="Company name">
                <input className="input" value={form.company_name} onChange={(event) => updateField("company_name", event.target.value)} />
              </Field>
              <Field label="NTN">
                <input className="input" value={form.ntn} onChange={(event) => updateField("ntn", event.target.value)} />
              </Field>
            </>
          )}
          {(kind === "customer" || kind === "technician") && (
            <Field label="Price tier">
              <select className="input" value={form.price_tier} onChange={(event) => updateField("price_tier", event.target.value)} disabled={kind === "technician"}>
                <option value="retail">Retail</option>
                <option value="wholesale">Wholesale</option>
                <option value="technician">Technician</option>
              </select>
            </Field>
          )}
          {(kind === "staff" || kind === "technician") && (
            <Field label="Role / designation">
              <input className="input" value={form.role} onChange={(event) => updateField("role", event.target.value)} placeholder={kind === "staff" ? "Cashier, Pharmacist…" : "CCTV technician"} />
            </Field>
          )}
          <Field label="Address" className="sm:col-span-2">
            <input className="input" value={form.address} onChange={(event) => updateField("address", event.target.value)} placeholder="Area, city" />
          </Field>
          <Field label="Opening balance">
            <input type="number" className="input" value={form.opening_balance} onChange={(event) => updateField("opening_balance", event.target.value)} placeholder="0" />
          </Field>
          <Field label="Notes">
            <input className="input" value={form.notes} onChange={(event) => updateField("notes", event.target.value)} placeholder="Optional" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={Boolean(ledgerParty)}
        onClose={() => setLedgerParty(null)}
        title={ledgerParty ? `${ledgerParty.name} · Ledger` : "Ledger"}
        description={config.canPay ? "Running balance with every invoice and payment." : ""}
        size="xl"
        footer={
          ledgerParty && config.canPay ? (
            <>
              <button onClick={() => setLedgerParty(null)} className="btn-outline">Close</button>
              <button
                onClick={() => {
                  const party = ledgerParty;
                  setLedgerParty(null);
                  openPayment(party);
                }}
                className="btn-primary"
              >
                <HandCoins size={15} /> {config.paymentLabel}
              </button>
            </>
          ) : (
            <button onClick={() => setLedgerParty(null)} className="btn-outline">Close</button>
          )
        }
      >
        {!ledgerParty ? null : ledgerQuery.isLoading ? (
          <LoadingBlock label="Loading ledger…" />
        ) : ledgerQuery.error ? (
          <ErrorBlock error={ledgerQuery.error} onRetry={ledgerQuery.refetch} />
        ) : (
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-ink-50 px-4 py-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Party</p>
                <p className="mt-0.5 text-sm font-bold text-ink-900">{ledgerParty.name}</p>
                <p className="text-[11px] text-ink-400">{ledgerParty.phone}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">Current balance</p>
                <p className="mt-0.5 font-display text-xl font-bold text-ink-950">{currency(ledgerQuery.data.balance)}</p>
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-ink-100">
              <table className="table-base">
                <thead>
                  <tr>
                    <th className="th">Date</th>
                    <th className="th">Description</th>
                    <th className="th">Reference</th>
                    <th className="th text-right">Debit</th>
                    <th className="th text-right">Credit</th>
                    <th className="th text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {ledgerQuery.data.entries.map((entry, index) => (
                    <tr key={`${entry.reference}-${index}`} className="hover:bg-ink-50/50">
                      <td className="td text-[11px]">{shortDate(entry.date)}</td>
                      <td className="td text-[12px] font-medium text-ink-800">{entry.description}</td>
                      <td className="td font-mono text-[11px] text-ink-400">{entry.reference || "—"}</td>
                      <td className="td text-right text-[12px]">{entry.debit ? currency(entry.debit) : "—"}</td>
                      <td className="td text-right text-[12px]">{entry.credit ? currency(entry.credit) : "—"}</td>
                      <td className="td text-right text-[12px] font-bold text-ink-900">{currency(entry.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!ledgerQuery.data.entries.length && <EmptyState title="No ledger entries yet" description="Sales and payments will appear here." />}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(paymentParty)}
        onClose={() => setPaymentParty(null)}
        title={config.paymentTitle}
        description={paymentParty ? `${paymentParty.name} · outstanding ${currency(paymentParty.balance)}` : ""}
        footer={
          <>
            <button onClick={() => setPaymentParty(null)} className="btn-outline">Cancel</button>
            <button onClick={savePayment} disabled={paying} className="btn-primary">{paying ? "Saving…" : "Record payment"}</button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-amber-600">Outstanding</p>
              <p className="mt-1 font-display text-lg font-bold text-amber-800">{currency(paymentParty?.balance)}</p>
            </div>
            <div className="rounded-xl bg-brand-50 p-3">
              <p className="text-[9px] font-bold uppercase tracking-wider text-brand-600">After payment</p>
              <p className="mt-1 font-display text-lg font-bold text-brand-800">
                {currency(Math.max(Number(paymentParty?.balance || 0) - Number(payment.amount || 0), 0))}
              </p>
            </div>
          </div>
          <Field label="Amount">
            <input type="number" min="0" className="input" value={payment.amount} onChange={(event) => setPayment((current) => ({ ...current, amount: event.target.value }))} autoFocus />
          </Field>
          <Field label="Payment method">
            <select className="input" value={payment.method} onChange={(event) => setPayment((current) => ({ ...current, method: event.target.value }))}>
              <option value="cash">Cash</option>
              <option value="easypaisa">Easypaisa</option>
              <option value="jazzcash">JazzCash</option>
              <option value="bank">Bank transfer</option>
              <option value="card">Card</option>
            </select>
          </Field>
          <Field label="Note / reference">
            <input className="input" value={payment.note} onChange={(event) => setPayment((current) => ({ ...current, note: event.target.value }))} placeholder="Optional" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
