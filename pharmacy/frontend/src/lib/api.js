const BASE = "/api/pharmacy";
export const TOKEN_KEY = "alshifa_pharmacy_token";

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be blocked in private browsing; the session still works.
  }
}

function buildQuery(params) {
  if (!params) return "";
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") {
      search.set(key, value);
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

function extractError(data, status) {
  if (!data) return `Request failed (${status})`;
  if (typeof data === "string") return data;
  if (data.detail) return data.detail;
  const first = Object.entries(data)[0];
  if (first) {
    const [field, value] = first;
    const message = Array.isArray(value) ? value[0] : value;
    return field === "non_field_errors" ? message : `${field}: ${message}`;
  }
  return `Request failed (${status})`;
}

async function request(path, { method = "GET", body, params } = {}) {
  const token = getToken();
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Token ${token}`;

  const response = await fetch(`${BASE}${path}${buildQuery(params)}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (response.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new Event("pharmacy:unauthorized"));
  }
  if (!response.ok) {
    throw new Error(extractError(data, response.status));
  }
  return data;
}

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body) => request(path, { method: "POST", body }),
  patch: (path, body) => request(path, { method: "PATCH", body }),
  put: (path, body) => request(path, { method: "PUT", body }),
  delete: (path) => request(path, { method: "DELETE" }),
};

export const endpoints = {
  login: (body) => api.post("/auth/login/", body),
  logout: () => api.post("/auth/logout/", {}),
  me: () => api.get("/auth/me/"),
  dashboard: () => api.get("/dashboard/"),
  meta: () => api.get("/meta/"),
  products: (params) => api.get("/products/", params),
  batches: (params) => api.get("/batches/", params),
  parties: (params) => api.get("/parties/", params),
  ledger: (id) => api.get(`/parties/${id}/ledger/`),
  sales: (params) => api.get("/sales/", params),
  sale: (id) => api.get(`/sales/${id}/`),
  purchases: (params) => api.get("/purchases/", params),
  reports: (params) => api.get("/reports/", params),
  settings: () => api.get("/settings/"),
  createSale: (body) => api.post("/sales/", body),
  createPurchase: (body) => api.post("/purchases/", body),
  createPayment: (body) => api.post("/payments/", body),
  createProduct: (body) => api.post("/products/", body),
  updateProduct: (id, body) => api.patch(`/products/${id}/`, body),
  createParty: (body) => api.post("/parties/", body),
  adjustStock: (body) => api.post("/stock-adjust/", body),
  updateSettings: (body) => api.patch("/settings/", body),
  resetDemo: () => api.post("/demo/reset/", {}),
};
