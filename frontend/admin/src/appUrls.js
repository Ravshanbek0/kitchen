// Har bir xodim ilovasining ro'yxatdan o'tish sahifasi shu yerda ochiladi (taklif
// havolasi/QR shu manzilga token bilan yo'naltiradi).
// Tartib: 1) .env dagi VITE_*_APP_URL  2) lokal ishlab chiqishda localhost portlari
// 3) boshqa hollarda (deploy) Vercel'dagi haqiqiy loyiha manzillari.
const isLocal = typeof window !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);

export const APP_URLS = {
  waiter: import.meta.env.VITE_WAITER_APP_URL || (isLocal ? "http://localhost:5177" : "https://qozon-afitsant.vercel.app"),
  courier: import.meta.env.VITE_DELIVERY_APP_URL || (isLocal ? "http://localhost:5174" : "https://qozon-kuryer.vercel.app"),
  warehouse_keeper: import.meta.env.VITE_WAREHOUSE_APP_URL || (isLocal ? "http://localhost:5179" : "https://qozon-ombor.vercel.app"),
};

export const CUSTOMER_APP_URL = import.meta.env.VITE_CUSTOMER_APP_URL || (isLocal ? "http://localhost:5181" : "https://qozon-app.vercel.app");
