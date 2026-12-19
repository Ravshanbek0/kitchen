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

  listIngredients: () => request("/inventory/ingredients/"),
  createIngredient: (payload) => request("/inventory/ingredients/", { method: "POST", body: JSON.stringify(payload) }),
  updateIngredient: (id, payload) => request(`/inventory/ingredients/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),

  searchIngredientCatalog: (query) => request(`/inventory/catalog/?search=${encodeURIComponent(query)}`),
  lookupIngredientBarcode: (barcode) => request(`/inventory/catalog/?barcode=${encodeURIComponent(barcode)}`),
  findIngredientByBarcode: (barcode) => request(`/inventory/ingredients/?barcode=${encodeURIComponent(barcode)}`),

  listStockMovements: (ingredientId) => request(`/inventory/movements/${ingredientId ? `?ingredientId=${ingredientId}` : ""}`),
  createStockMovement: (payload) => request("/inventory/movements/", { method: "POST", body: JSON.stringify(payload) }),
  receiveStock: (ingredientId, payload) =>
    request(`/inventory/ingredients/${ingredientId}/receive/`, { method: "POST", body: JSON.stringify(payload) }),
};
