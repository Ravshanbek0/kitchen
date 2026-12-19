// QOZON backend (Django + DRF) bilan aloqa — faqat shu fayl orqali.
import { getAuth, clearAuth } from "./auth";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const auth = getAuth();
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (auth?.access) headers.Authorization = `Bearer ${auth.access}`;
  const res = await fetch(`${API_URL}/api${path}`, { ...options, headers });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* bo'sh javob */
  }
  if (res.status === 401 && auth) clearAuth();
  if (!res.ok) {
    const firstFieldError = !Array.isArray(data) && typeof data === "object" ? Object.values(data)[0] : null;
    const message =
      data.error ||
      data.detail ||
      (Array.isArray(data.non_field_errors) && data.non_field_errors[0]) ||
      (Array.isArray(firstFieldError) && firstFieldError[0]) ||
      "Server bilan bog'lanishda xatolik yuz berdi";
    throw new Error(message);
  }
  return data;
}

export const api = {
  login: (username, password) =>
    request("/auth/staff/login/", { method: "POST", body: JSON.stringify({ username, password }) }),
  listProducts: () => request("/accounts/products/"),
  // since — ISO sana: faqat shundan keyingi buyurtmalarni so'raydi, shu bilan jonli
  // ekran restoranning butun tarixini har 3 soniyada qayta yuklamaydi.
  listOrders: (since) => request(since ? `/orders/?since=${encodeURIComponent(since)}` : "/orders/"),
  createOrder: (payload) => request("/orders/pos/", { method: "POST", body: JSON.stringify(payload) }),
  setOrderStatus: (id, status) =>
    request(`/orders/${id}/status/`, { method: "POST", body: JSON.stringify({ status }) }),
  setItemReady: (id, index, ready = true) =>
    request(`/orders/${id}/item-status/`, { method: "POST", body: JSON.stringify({ index, ready }) }),

  listTables: () => request("/tables/"),
  tableOrders: (id) => request(`/tables/${id}/orders/`),
  payTable: (id, { cashAmount = 0, cardAmount = 0 }) =>
    request(`/tables/${id}/pay/`, { method: "POST", body: JSON.stringify({ cashAmount, cardAmount }) }),
  requestTablePayment: (id, requested = true) =>
    request(`/tables/${id}/request-payment/`, { method: "POST", body: JSON.stringify({ requested }) }),
};
