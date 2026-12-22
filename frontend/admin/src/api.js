// QOZON backend (Django + DRF) bilan aloqa — faqat shu fayl orqali.
import { getAuth, setAuth, clearAuth } from "./auth";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// Access token 12 soatdan keyin eskiradi. Avval shu payt xodim darhol tizimdan chiqarib
// yuborilar edi — endi saqlangan refresh token (14 kun) bilan yangi access token so'raladi,
// smena davomida qayta login qilishga hojat qolmaydi. Bir nechta so'rov bir vaqtda 401
// olsa ham, faqat bitta /refresh/ chaqiruvi yuboriladi (refreshPromise orqali ulashiladi).
let refreshPromise = null;
async function refreshAccessToken(refreshToken) {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_URL}/api/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.access || null)
      .catch(() => null)
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

async function request(path, options = {}) {
  let auth = getAuth();
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (auth?.access) headers.Authorization = `Bearer ${auth.access}`;
  let res = await fetch(`${API_URL}/api${path}`, { ...options, headers });
  if (res.status === 401 && auth?.refresh) {
    const newAccess = await refreshAccessToken(auth.refresh);
    if (newAccess) {
      auth = { ...auth, access: newAccess };
      setAuth(auth);
      headers.Authorization = `Bearer ${newAccess}`;
      res = await fetch(`${API_URL}/api${path}`, { ...options, headers });
    }
  }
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

async function uploadFile(path, file) {
  const auth = getAuth();
  const body = new FormData();
  body.append("file", file);
  const headers = {};
  if (auth?.access) headers.Authorization = `Bearer ${auth.access}`;
  const res = await fetch(`${API_URL}/api${path}`, { method: "POST", headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Rasm yuklashda xatolik yuz berdi");
  return data;
}

export const api = {
  login: (username, password) =>
    request("/auth/staff/login/", { method: "POST", body: JSON.stringify({ username, password }) }),
  // since — ISO sana: faqat shundan keyingi buyurtmalarni so'raydi, shu bilan jonli
  // ekran (har 3 soniyada so'raladi) restoranning butun tarixini har safar qayta
  // yuklab olishdan saqlanadi (kassa/oshxona ilovalaridagi bilan bir xil yondashuv).
  listOrders: (since) => request(since ? `/orders/?since=${encodeURIComponent(since)}` : "/orders/"),
  setOrderStatus: (orderId, status) => request(`/orders/${orderId}/status/`, { method: "POST", body: JSON.stringify({ status }) }),

  getRestaurantSettings: () => request("/accounts/restaurant/"),
  updateRestaurantSettings: (payload) => request("/accounts/restaurant/", { method: "PATCH", body: JSON.stringify(payload) }),

  listCouriers: () => request("/accounts/couriers/"),
  createCourier: (payload) => request("/accounts/couriers/", { method: "POST", body: JSON.stringify(payload) }),
  toggleCourier: (id, isActive) => request(`/accounts/couriers/${id}/`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
  resetCourierPassword: (id, password) => request(`/accounts/couriers/${id}/`, { method: "PATCH", body: JSON.stringify({ password }) }),
  rejectCourier: (id) => request(`/accounts/couriers/${id}/`, { method: "DELETE" }),

  listCashiers: () => request("/accounts/cashiers/"),
  createCashier: (payload) => request("/accounts/cashiers/", { method: "POST", body: JSON.stringify(payload) }),
  toggleCashier: (id, isActive) => request(`/accounts/cashiers/${id}/`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
  resetCashierPassword: (id, password) => request(`/accounts/cashiers/${id}/`, { method: "PATCH", body: JSON.stringify({ password }) }),

  listKitchenStaff: () => request("/accounts/kitchen-staff/"),
  createKitchenStaff: (payload) => request("/accounts/kitchen-staff/", { method: "POST", body: JSON.stringify(payload) }),
  toggleKitchenStaff: (id, isActive) => request(`/accounts/kitchen-staff/${id}/`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
  resetKitchenStaffPassword: (id, password) => request(`/accounts/kitchen-staff/${id}/`, { method: "PATCH", body: JSON.stringify({ password }) }),

  listProducts: () => request("/accounts/products/?all=1"),
  createProduct: (payload) => request("/accounts/products/", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id, payload) => request(`/accounts/products/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteProduct: (id) => request(`/accounts/products/${id}/`, { method: "DELETE" }),
  bulkCreateProducts: (items) => request("/accounts/products/bulk/", { method: "POST", body: JSON.stringify({ items }) }),
  analyzeMenuImage: (file) => uploadFile("/accounts/menu/analyze-image/", file),

  uploadImage: (file) => uploadFile("/accounts/upload/", file),

  listCategories: () => request("/accounts/categories/"),
  createCategory: (payload) => request("/accounts/categories/", { method: "POST", body: JSON.stringify(payload) }),

  listBanners: () => request("/accounts/banners/"),
  createBanner: (payload) => request("/accounts/banners/", { method: "POST", body: JSON.stringify(payload) }),
  updateBanner: (id, payload) => request(`/accounts/banners/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteBanner: (id) => request(`/accounts/banners/${id}/`, { method: "DELETE" }),

  listWaiters: () => request("/accounts/waiters/"),
  createWaiter: (payload) => request("/accounts/waiters/", { method: "POST", body: JSON.stringify(payload) }),
  toggleWaiter: (id, isActive) => request(`/accounts/waiters/${id}/`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
  resetWaiterPassword: (id, password) => request(`/accounts/waiters/${id}/`, { method: "PATCH", body: JSON.stringify({ password }) }),
  rejectWaiter: (id) => request(`/accounts/waiters/${id}/`, { method: "DELETE" }),

  listWarehouseKeepers: () => request("/accounts/warehouse-keepers/"),
  createWarehouseKeeper: (payload) => request("/accounts/warehouse-keepers/", { method: "POST", body: JSON.stringify(payload) }),
  toggleWarehouseKeeper: (id, isActive) => request(`/accounts/warehouse-keepers/${id}/`, { method: "PATCH", body: JSON.stringify({ isActive }) }),
  resetWarehouseKeeperPassword: (id, password) => request(`/accounts/warehouse-keepers/${id}/`, { method: "PATCH", body: JSON.stringify({ password }) }),
  rejectWarehouseKeeper: (id) => request(`/accounts/warehouse-keepers/${id}/`, { method: "DELETE" }),

  getInvite: (role) => request(`/accounts/invites/${role}/`),
  rotateInvite: (role) => request(`/accounts/invites/${role}/rotate/`, { method: "POST" }),
  revokeInvite: (role) => request(`/accounts/invites/${role}/revoke/`, { method: "POST" }),

  searchIngredientCatalog: (query) => request(`/inventory/catalog/?search=${encodeURIComponent(query)}`),
  lookupIngredientBarcode: (barcode) => request(`/inventory/catalog/?barcode=${encodeURIComponent(barcode)}`),

  listTables: () => request("/tables/"),
  createTable: (payload) => request("/tables/", { method: "POST", body: JSON.stringify(payload) }),
  bulkCreateTables: (payload) => request("/tables/bulk/", { method: "POST", body: JSON.stringify(payload) }),
  updateTable: (id, payload) => request(`/tables/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteTable: (id) => request(`/tables/${id}/`, { method: "DELETE" }),

  listIngredients: () => request("/inventory/ingredients/"),
  createIngredient: (payload) => request("/inventory/ingredients/", { method: "POST", body: JSON.stringify(payload) }),
  updateIngredient: (id, payload) => request(`/inventory/ingredients/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteIngredient: (id) => request(`/inventory/ingredients/${id}/`, { method: "DELETE" }),

  listRecipeItems: (productId) => request(`/inventory/recipe-items/${productId ? `?productId=${productId}` : ""}`),
  createRecipeItem: (payload) => request("/inventory/recipe-items/", { method: "POST", body: JSON.stringify(payload) }),
  deleteRecipeItem: (id) => request(`/inventory/recipe-items/${id}/`, { method: "DELETE" }),

  listStockMovements: (ingredientId) => request(`/inventory/movements/${ingredientId ? `?ingredientId=${ingredientId}` : ""}`),
  createStockMovement: (payload) => request("/inventory/movements/", { method: "POST", body: JSON.stringify(payload) }),
};
