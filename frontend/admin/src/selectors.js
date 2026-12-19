// Haqiqiy backend buyurtmalaridan (liveOrders, 3 soniyada bir yangilanadi) sahifalar uchun
// statistika hisoblaydigan sof funksiyalar. Bitta restoran = bitta admin panel bo'lgani uchun
// bu yerda "filial" tushunchasi yo'q — eski mock "branches" o'rniga buyurtma turi
// (yetkazib berish/olib ketish/restoranda) bo'yicha taqsimot ishlatiladi.

const PAYMENT_LABEL = { cash: "Naqd pul", click: "Click", payme: "Payme" };
const PAYMENT_CLS = { cash: "olive", click: "terra", payme: "gold" };
const ORDER_TYPE_LABEL = { delivery: "Yetkazib berish", pickup: "Olib ketish", dine_in: "Restoranda" };
const DAY_LABEL = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"]; // Date.getDay(): 0 = yakshanba

// Daromad/savdo hisob-kitoblariga kiradigan buyurtmalar: bekor qilinmagan va to'langan.
const revenueOrders = (orders) => orders.filter((o) => o.status !== "cancelled" && o.isPaid);

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};
const isSameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

export function computeTodayStats(orders) {
  const today = new Date();
  const todays = revenueOrders(orders).filter((o) => isSameDay(o.createdAt, today));
  const revenue = todays.reduce((s, o) => s + o.total, 0);
  const count = todays.length;
  return { revenue, count, avgCheck: count ? Math.round(revenue / count) : 0 };
}

export function computeWeeklyRevenue(orders) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - (6 - i));
    return d;
  });
  const paid = revenueOrders(orders);
  const series = days.map((d) => ({
    day: DAY_LABEL[d.getDay()],
    value: paid.filter((o) => isSameDay(o.createdAt, d)).reduce((s, o) => s + o.total, 0),
  }));
  return { series, total: series.reduce((s, d) => s + d.value, 0) };
}

export function computeSoldByProduct(orders) {
  const map = new Map();
  revenueOrders(orders).forEach((o) => {
    (o.items || []).forEach((item) => map.set(item.id, (map.get(item.id) || 0) + item.quantity));
  });
  return map;
}

export function computeTopProducts(orders, products, limit = 5) {
  const soldMap = computeSoldByProduct(orders);
  const byId = new Map(products.map((p) => [p.id, p]));
  return [...soldMap.entries()]
    .map(([id, sold]) => ({ product: byId.get(id), sold }))
    .filter((x) => x.product)
    .sort((a, b) => b.sold - a.sold)
    .slice(0, limit);
}

export function computeCategorySales(orders, products) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const totals = new Map();
  let grand = 0;
  revenueOrders(orders).forEach((o) => {
    (o.items || []).forEach((item) => {
      const cat = byId.get(item.id)?.category || "Boshqa";
      const amount = item.price * item.quantity;
      totals.set(cat, (totals.get(cat) || 0) + amount);
      grand += amount;
    });
  });
  return [...totals.entries()]
    .map(([name, amount]) => ({ name, amount, pct: grand ? Math.round((amount / grand) * 100) : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

// Har bir afitsant qaysi kuni nechta buyurtmaga (stol) xizmat qilgani va qancha
// so'mlik savdo qilgani — faqat bekor qilinmagan, to'langan buyurtmalar hisobga olinadi
// (boshqa hisobotlardagi kabi), chunki hali to'lanmagan/bekor bo'lishi mumkin bo'lgan
// buyurtma hali yakunlangan xizmat emas.
export function computeWaiterStats(orders, waiters) {
  const byWaiterDay = new Map();
  revenueOrders(orders).filter((o) => o.waiterId).forEach((o) => {
    const day = startOfDay(o.createdAt);
    const key = `${o.waiterId}:${day.getTime()}`;
    const entry = byWaiterDay.get(key) || { waiterId: o.waiterId, date: day, count: 0, revenue: 0 };
    entry.count += 1;
    entry.revenue += o.total;
    byWaiterDay.set(key, entry);
  });
  const entriesByWaiter = new Map();
  byWaiterDay.forEach((entry) => {
    const list = entriesByWaiter.get(entry.waiterId) || [];
    list.push(entry);
    entriesByWaiter.set(entry.waiterId, list);
  });
  return waiters
    .map((w) => {
      const days = (entriesByWaiter.get(w.id) || []).sort((a, b) => b.date - a.date);
      return {
        id: w.id,
        name: w.displayName,
        totalOrders: days.reduce((s, d) => s + d.count, 0),
        totalRevenue: days.reduce((s, d) => s + d.revenue, 0),
        days,
      };
    })
    .sort((a, b) => b.totalOrders - a.totalOrders);
}

// Bitta afitsantning to'liq xizmat tarixi, kunlar bo'yicha guruhlangan (har bir kun —
// sarlavha, ichida shu kunning buyurtmalari — Payme/bank ko'chirmasi uslubida).
export function computeWaiterOrderHistory(orders, waiterId) {
  const byDay = new Map();
  revenueOrders(orders).filter((o) => o.waiterId === waiterId).forEach((o) => {
    const day = startOfDay(o.createdAt);
    const key = day.getTime();
    const entry = byDay.get(key) || { date: day, orders: [], count: 0, revenue: 0 };
    entry.orders.push(o);
    entry.count += 1;
    entry.revenue += o.total;
    byDay.set(key, entry);
  });
  return [...byDay.values()]
    .map((e) => ({ ...e, orders: e.orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) }))
    .sort((a, b) => b.date - a.date);
}

export function computePaymentBreakdown(orders) {
  const totals = new Map();
  let grand = 0;
  revenueOrders(orders).forEach((o) => {
    totals.set(o.paymentMethod, (totals.get(o.paymentMethod) || 0) + o.total);
    grand += o.total;
  });
  return [...totals.entries()]
    .map(([method, amount]) => ({
      name: PAYMENT_LABEL[method] || method,
      cls: PAYMENT_CLS[method] || "olive",
      amount,
      pct: grand ? Math.round((amount / grand) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function computeOrderTypeBreakdown(orders) {
  const revenueByType = new Map();
  const countByType = new Map();
  let grand = 0;
  revenueOrders(orders).forEach((o) => {
    revenueByType.set(o.orderType, (revenueByType.get(o.orderType) || 0) + o.total);
    countByType.set(o.orderType, (countByType.get(o.orderType) || 0) + 1);
    grand += o.total;
  });
  return [...revenueByType.entries()]
    .map(([type, revenue]) => ({
      name: ORDER_TYPE_LABEL[type] || type,
      orders: countByType.get(type) || 0,
      revenue,
      share: grand ? Math.round((revenue / grand) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

function formatRelativeDate(date) {
  if (!date) return "—";
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (diffDays <= 0) return "Bugun";
  if (diffDays === 1) return "Kecha";
  return `${diffDays} kun oldin`;
}

function tierFor(orderCount, spent) {
  if (orderCount >= 15 || spent >= 1500000) return "VIP";
  if (orderCount >= 5) return "Doimiy";
  return "Oddiy";
}

// Mijozlar bazasi — backendda alohida "Customer" admin ko'rinishi yo'q, shuning uchun
// restoranning haqiqiy buyurtmalarini telefon raqami bo'yicha guruhlab hisoblanadi
// (stolga ochilgan/afitsant buyurtmalarida telefon bo'lmaydi — ular hisobga kirmaydi).
export function computeCustomers(orders) {
  const byPhone = new Map();
  orders.filter((o) => o.phone).forEach((o) => {
    const entry = byPhone.get(o.phone) || { name: o.customerName, phone: o.phone, orders: 0, spent: 0, lastDate: null };
    entry.orders += 1;
    if (o.status !== "cancelled" && o.isPaid) entry.spent += o.total;
    const created = new Date(o.createdAt);
    if (!entry.lastDate || created > entry.lastDate) {
      entry.lastDate = created;
      entry.name = o.customerName || entry.name;
    }
    byPhone.set(o.phone, entry);
  });
  return [...byPhone.values()]
    .map((c) => ({ ...c, tier: tierFor(c.orders, c.spent), last: formatRelativeDate(c.lastDate) }))
    .sort((a, b) => b.spent - a.spent);
}
