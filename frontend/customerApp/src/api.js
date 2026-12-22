// QOZON backend (Django + DRF) bilan aloqa — faqat shu fayl orqali.
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* bo'sh javob */
  }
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
  listRestaurants: () => request("/public/restaurants/"),
  getRestaurant: (slug) => request(`/public/restaurants/${slug}/`),
  requestOtp: (phone) => request("/auth/customer/request-otp/", { method: "POST", body: JSON.stringify({ phone }) }),
  verifyOtp: (phone, code, name) =>
    request("/auth/customer/verify-otp/", { method: "POST", body: JSON.stringify({ phone, code, name }) }),
  createOrder: (payload) => request("/orders/", { method: "POST", body: JSON.stringify(payload) }),
  // Token URL'da (?token=...) emas, maxsus sarlavhada yuboriladi — aks holda server/proksi
  // loglarida ochiq qolib ketar edi (loglar odatda so'rov manzilini saqlaydi).
  getOrder: (id, customerToken) =>
    request(`/orders/${id}/`, { headers: customerToken ? { "X-Customer-Token": customerToken } : {} }),
};
