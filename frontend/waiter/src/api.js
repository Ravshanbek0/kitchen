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
  getInvite: (token) => request(`/public/invites/${token}/`),
  registerInvite: (token, payload) =>
    request(`/public/invites/${token}/register/`, { method: "POST", body: JSON.stringify(payload) }),
  listProducts: () => request("/accounts/products/"),
  listTables: () => request("/tables/"),
  tableOrders: (id) => request(`/tables/${id}/orders/`),
  createTableOrder: (payload) => request("/orders/table/", { method: "POST", body: JSON.stringify(payload) }),
  cancelOrder: (id) => request(`/orders/${id}/status/`, { method: "POST", body: JSON.stringify({ status: "cancelled" }) }),
  confirmPickedUp: (id) => request(`/orders/${id}/status/`, { method: "POST", body: JSON.stringify({ status: "picked_up" }) }),
  confirmServed: (id) => request(`/orders/${id}/status/`, { method: "POST", body: JSON.stringify({ status: "delivered" }) }),
  requestTablePayment: (id, requested = true) =>
    request(`/tables/${id}/request-payment/`, { method: "POST", body: JSON.stringify({ requested }) }),
  transferTable: (id, targetTableId) =>
    request(`/tables/${id}/transfer/`, { method: "POST", body: JSON.stringify({ targetTableId }) }),
};
