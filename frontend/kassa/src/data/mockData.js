export const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

export const categories = [
  "Barchasi", "Osh", "Issiq taomlar", "Salatlar", "Ichimliklar", "Qo‘shimcha",
];

export const products = [
  { id: 1, name: "Osh — to‘yona", desc: "Mol go‘shti, sariq sabzi, no‘xat", price: 32000, cat: "Osh", img: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500&q=85" },
  { id: 2, name: "Osh — choyxona", desc: "An’anaviy Farg‘ona oshi", price: 28000, cat: "Osh", img: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500&q=85" },
  { id: 3, name: "Qozon kabob", desc: "Kartoshka va shirador mol go‘shti", price: 49000, cat: "Issiq taomlar", img: "https://images.unsplash.com/photo-1544025162-d76694265947?w=500&q=85" },
  { id: 4, name: "Manti", desc: "5 dona · qaymoq bilan", price: 26000, cat: "Issiq taomlar", img: "https://images.unsplash.com/photo-1563245369-7d9059a1a2b1?w=500&q=85" },
  { id: 5, name: "Norin", desc: "Uy usulida, ot go‘shti bilan", price: 30000, cat: "Issiq taomlar", img: "https://images.unsplash.com/photo-1547592180-85f173990554?w=500&q=85" },
  { id: 6, name: "Achichuk", desc: "Pomidor, piyoz, rayhon", price: 12000, cat: "Salatlar", img: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500&q=85" },
  { id: 7, name: "Suzma", desc: "Yangi ko‘katlar bilan", price: 10000, cat: "Salatlar", img: "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=500&q=85" },
  { id: 8, name: "Patir non", desc: "Tandirda pishirilgan", price: 7000, cat: "Qo‘shimcha", img: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&q=85" },
  { id: 9, name: "Coca-Cola", desc: "0.5 l · sovutilgan", price: 10000, cat: "Ichimliklar", img: "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=500&q=85" },
  { id: 10, name: "Ko‘k choy", desc: "Choynakda", price: 8000, cat: "Ichimliklar", img: "https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=500&q=85" },
];

export const initialOrders = [
  { id: "QZ-1048", name: "Dilshod Karimov", type: "Yetkazib berish", status: "new", time: "12:42", elapsed: 4, priority: true, phone: "+998 90 123 45 67", address: "Yunusobod, 4-mavze, 12-uy", payment: "Click", courier: "—", note: "Achchiq qalampir alohida", items: [{ name: "Osh — to‘yona", qty: 2, price: 32000 }, { name: "Achichuk", qty: 1, price: 12000 }, { name: "Coca-Cola", qty: 2, price: 10000 }] },
  { id: "QZ-1047", name: "Madina Ismoilova", type: "Olib ketish", status: "preparing", time: "12:36", elapsed: 10, priority: false, phone: "+998 93 555 20 20", address: "—", payment: "Naqd pul", courier: "—", note: "Piyozsiz", items: [{ name: "Manti", qty: 2, price: 26000 }, { name: "Suzma", qty: 1, price: 10000 }] },
  { id: "QZ-1046", name: "Azizbek Sobirov", type: "Restoranda", status: "ready", time: "12:30", elapsed: 16, priority: false, phone: "+998 97 111 22 33", address: "Stol № 8", payment: "Payme", courier: "—", note: "", items: [{ name: "Qozon kabob", qty: 1, price: 49000 }, { name: "Ko‘k choy", qty: 1, price: 8000 }] },
  { id: "QZ-1045", name: "Jasur Aliyev", type: "Yetkazib berish", status: "handed", time: "12:18", elapsed: 28, priority: false, phone: "+998 99 222 33 44", address: "Mirzo Ulug‘bek, Buyuk Ipak yo‘li", payment: "Click", courier: "Akmal · 01 A 777 AA", note: "Domofon 24", items: [{ name: "Osh — choyxona", qty: 2, price: 28000 }, { name: "Patir non", qty: 2, price: 7000 }] },
];

export const statusMeta = {
  new: { label: "Yangi", cls: "new", next: "Qabul qilish" },
  preparing: { label: "Tayyorlanmoqda", cls: "preparing", next: "Tayyor deb belgilash" },
  ready: { label: "Tayyor", cls: "ready", next: "Kuryerga topshirish" },
  handed: { label: "Topshirildi", cls: "handed", next: null },
};

export const getOrderTotal = (order) =>
  order.total ?? order.items.reduce((sum, item) => sum + item.price * item.qty, 0);
