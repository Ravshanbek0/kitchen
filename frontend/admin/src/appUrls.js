// Har bir xodim ilovasining ro'yxatdan o'tish sahifasi shu yerda ochiladi (taklif
// havolasi/QR shu manzilga token bilan yo'naltiradi). Production'da haqiqiy domenlar
// .env'dagi VITE_*_APP_URL orqali beriladi.
export const APP_URLS = {
  waiter: import.meta.env.VITE_WAITER_APP_URL || "http://localhost:5177",
  courier: import.meta.env.VITE_DELIVERY_APP_URL || "http://localhost:5174",
  warehouse_keeper: import.meta.env.VITE_WAREHOUSE_APP_URL || "http://localhost:5179",
};
