export const money = (n) => new Intl.NumberFormat("uz-UZ").format(n) + " so‘m";
export const shortMoney = (n) =>
  n >= 1000000 ? (n / 1000000).toFixed(1).replace(".0", "") + " mln" : new Intl.NumberFormat("uz-UZ").format(n);

// Backend'dan (Django) keladigan buyurtmalar uchun holat kalitlari —
// apps/orders/models.py Order.Status bilan bir xil. Admin paneldagi barcha
// sahifalar (Dashboard/Orders/Reports) shu haqiqiy holatlardan foydalanadi.
export const liveStatusMeta = {
  placed: { label: "Yangi", cls: "new" },
  preparing: { label: "Tayyorlanmoqda", cls: "preparing" },
  ready: { label: "Tayyor", cls: "preparing" },
  accepted: { label: "Kuryerga biriktirildi", cls: "preparing" },
  on_the_way: { label: "Yo‘lda", cls: "route" },
  delivered: { label: "Yetkazildi", cls: "done" },
  cancelled: { label: "Bekor qilindi", cls: "cancel" },
};
