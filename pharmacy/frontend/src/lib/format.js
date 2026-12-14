export function currency(value, decimals = 0) {
  const number = Number(value || 0);
  return `Rs ${number.toLocaleString("en-PK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function plainNumber(value) {
  return Number(value || 0).toLocaleString("en-PK");
}

export function compact(value) {
  const number = Number(value || 0);
  if (Math.abs(number) >= 1000000) return `${(number / 1000000).toFixed(1)}M`;
  if (Math.abs(number) >= 1000) return `${(number / 1000).toFixed(1)}k`;
  return String(Math.round(number));
}

export function shortDate(value) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function dayMonth(value) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

export function dateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addMonthsISO(months = 12) {
  const [year, month, day] = todayISO().split("-").map(Number);
  const date = new Date(year, month - 1 + months, day);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

export function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function tierLabel(tier) {
  return { retail: "Retail", technician: "Technician", wholesale: "Wholesale" }[tier] || tier;
}

export function statusMeta(status) {
  switch (status) {
    case "paid":
      return { label: "Paid", tone: "green" };
    case "partial":
      return { label: "Partial", tone: "amber" };
    case "credit":
      return { label: "Credit", tone: "red" };
    case "void":
      return { label: "Void", tone: "slate" };
    default:
      return { label: status || "—", tone: "slate" };
  }
}

export function batchStatusMeta(status) {
  switch (status) {
    case "expired":
      return { label: "Expired", tone: "red" };
    case "critical":
      return { label: "Critical", tone: "amber" };
    case "near_expiry":
      return { label: "Near expiry", tone: "gold" };
    case "empty":
      return { label: "Empty", tone: "slate" };
    default:
      return { label: "Healthy", tone: "green" };
  }
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function daysLabel(days) {
  if (days === null || days === undefined) return "—";
  if (days < 0) return `${Math.abs(days)}d expired`;
  if (days === 0) return "Expires today";
  return `${days}d left`;
}
