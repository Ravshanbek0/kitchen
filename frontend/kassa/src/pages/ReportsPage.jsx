import React from "react";
import { ArrowUpRight, ShoppingBag, Wallet, Clock3, CircleDollarSign, MoreHorizontal, CalendarDays } from "lucide-react";
import { formatMoney, getOrderTotal } from "../data/mockData";

const PAYMENT_LABEL = { cash: "Naqd pul", card: "Karta", click: "Click", payme: "Payme", mixed: "Aralash" };
const PAYMENT_CLASS = { cash: "", card: "card", click: "click", payme: "payme", mixed: "mixed" };

function isSameDay(iso, ref) {
  if (!iso) return false;
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate();
}

export default function ReportsPage({ orders, time, cashierName }) {
  const todays = orders.filter((o) => isSameDay(o.rawCreatedAt, time));
  // Daromad — to'langan va bekor qilinmagan buyurtmalar bo'yicha (admin panelidagi bilan
  // bir xil formula). Avval bu yerda faqat "delivered" holatidagilar hisoblanar edi — stolda
  // ovqat yeb o'tirgan, hali hisobini yopmagan mijoz "delivered"ga tushib ketgani uchun pul
  // kelmasdan turib daromadga qo'shilib ketar, aksincha hisobi yopilgan ammo holati hali
  // "delivered"ga yetmagan buyurtma esa tushib qolar edi.
  const paid = todays.filter((o) => o.rawStatus !== "cancelled" && o.isPaid);
  // Topshirish vaqti faqat haqiqatan "delivered"ga yetgan buyurtmalar bo'yicha o'lchanadi —
  // bu pul emas, xizmat tezligi ko'rsatkichi.
  const delivered = todays.filter((o) => o.rawStatus === "delivered");

  const revenue = paid.reduce((sum, o) => sum + getOrderTotal(o), 0);
  const cashRevenue = paid
    .filter((o) => (o.rawPayment || "cash") === "cash")
    .reduce((sum, o) => sum + getOrderTotal(o), 0);

  const durations = delivered
    .map((o) => (o.deliveredAt && o.rawCreatedAt ? (new Date(o.deliveredAt) - new Date(o.rawCreatedAt)) / 60000 : null))
    .filter((v) => v !== null && v >= 0 && Number.isFinite(v));
  const avgMinutes = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;

  const cards = [
    { label: "JAMI SAVDO", value: formatMoney(revenue), Icon: CircleDollarSign, className: "dark-report", foot: "Bugungi yopilgan buyurtmalar" },
    { label: "BUYURTMALAR", value: `${todays.length} ta`, Icon: ShoppingBag, className: "", foot: "Bugungi jami buyurtma" },
    { label: "NAQD TUSHUM", value: formatMoney(cashRevenue), Icon: Wallet, className: "", foot: "Naqd to'langan buyurtmalar" },
    { label: "O'RTACHA VAQT", value: avgMinutes != null ? `${avgMinutes} daq.` : "—", Icon: Clock3, className: "", foot: "Qabuldan topshirishgacha" },
  ];

  const paymentGroups = paid.reduce((acc, o) => {
    const key = o.rawPayment || "cash";
    acc[key] = (acc[key] || 0) + getOrderTotal(o);
    return acc;
  }, {});
  const paymentRows = Object.entries(paymentGroups)
    .sort((a, b) => b[1] - a[1])
    .map(([key, amount]) => ({
      name: PAYMENT_LABEL[key] || key,
      cls: PAYMENT_CLASS[key] || "",
      amount,
      pct: revenue > 0 ? Math.round((amount / revenue) * 100) : 0,
    }));

  const typeGroups = paid.reduce((acc, o) => {
    acc[o.type] = acc[o.type] || { count: 0, amount: 0 };
    acc[o.type].count += 1;
    acc[o.type].amount += getOrderTotal(o);
    return acc;
  }, {});

  return (
    <div className="workspace">
      <div className="page-heading">
        <div><div className="eyebrow">BIZNES TAHLILI</div><h1>Kunlik hisobot <span className="heading-dot">.</span></h1><p>Savdo natijalari va smena ko‘rsatkichlari.</p></div>
        <div className="date-chip"><CalendarDays size={16} />{time.toLocaleDateString("uz-UZ", { day: "numeric", month: "long", year: "numeric" })}</div>
      </div>
      <div className="report-grid">
        {cards.map(({ label, value, Icon, className, foot }, index) => (
          <div className={`report-card ${className}`} key={label}>
            <span className={`report-icon ${index === 1 ? "terra-bg" : index === 2 ? "olive-bg" : index === 3 ? "gold-bg" : ""}`}><Icon size={19} /></span>
            <small>{label}</small><strong>{value}</strong>
            <span className={index === 0 ? "report-trend" : "report-sub"}>{index === 0 && <ArrowUpRight size={14} />}{foot}</span>
          </div>
        ))}
      </div>
      <div className="reports-lower">
        <section className="report-panel">
          <div className="panel-title"><div><h3>To‘lov usullari</h3><p>Bugungi yopilgan buyurtmalar bo‘yicha</p></div><MoreHorizontal size={19} /></div>
          {paymentRows.length === 0
            ? <p className="muted">Hali yopilgan buyurtma yo‘q</p>
            : paymentRows.map((row) => (
              <div className="payment-stat" key={row.name}><div><b>{row.name}</b><span>{formatMoney(row.amount)}</span></div><div className="bar-track"><i className={row.cls} style={{ width: `${row.pct}%` }} /></div><small>{row.pct}%</small></div>
            ))}
        </section>
        <section className="report-panel">
          <div className="panel-title"><div><h3>Turlar bo‘yicha</h3><p>{cashierName ? `${cashierName} · ` : ""}Bugungi yopilgan buyurtmalar</p></div><span className="live-pill"><i /> Faol</span></div>
          {Object.keys(typeGroups).length === 0
            ? <p className="muted">Hali yopilgan buyurtma yo‘q</p>
            : Object.entries(typeGroups).map(([type, { count, amount }]) => (
              <div className="shift-row" key={type}><span>{type} · {count} ta</span><b>{formatMoney(amount)}</b></div>
            ))}
          <div className="shift-total"><span>Jami</span><strong>{formatMoney(revenue)}</strong></div>
        </section>
      </div>
    </div>
  );
}
