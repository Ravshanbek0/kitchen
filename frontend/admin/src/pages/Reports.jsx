import React, { useMemo } from "react";
import { CircleDollarSign, CalendarDays, Repeat, TrendingUp, Download } from "lucide-react";
import { money, shortMoney } from "../data/mockData";
import {
  computeCategorySales, computeCustomers, computeOrderTypeBreakdown, computePaymentBreakdown, computeWeeklyRevenue, computeWaiterStats,
} from "../selectors";

const STATUS_LABEL = { placed: "Yangi", preparing: "Tayyorlanmoqda", ready: "Tayyor", picked_up: "Afitsant oldi", accepted: "Qabul qilindi", on_the_way: "Yo'lda", delivered: "Yetkazildi", cancelled: "Bekor qilindi" };

function csvCell(value) {
  const str = String(value ?? "");
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function exportOrdersCsv(orders) {
  const header = ["Buyurtma", "Sana", "Mijoz", "Turi", "Holati", "To'lov usuli", "Summa"];
  const rows = orders.map((o) => [
    o.id, new Date(o.createdAt).toLocaleString("uz-UZ"), o.customerName || "",
    o.type || "", STATUS_LABEL[o.status] || o.status, o.paymentMethod || "", o.total,
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hisobot-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports({ liveOrders, products, waiters = [] }) {
  const week = useMemo(() => computeWeeklyRevenue(liveOrders), [liveOrders]);
  const payments = useMemo(() => computePaymentBreakdown(liveOrders), [liveOrders]);
  const categorySales = useMemo(() => computeCategorySales(liveOrders, products), [liveOrders, products]);
  const orderTypes = useMemo(() => computeOrderTypeBreakdown(liveOrders), [liveOrders]);
  const customers = useMemo(() => computeCustomers(liveOrders), [liveOrders]);
  const waiterStats = useMemo(() => computeWaiterStats(liveOrders, waiters), [liveOrders, waiters]);

  const monthlyRevenue = liveOrders
    .filter((o) => o.status !== "cancelled" && o.isPaid)
    .reduce((s, o) => s + o.total, 0);
  const dailyAverage = week.series.length ? Math.round(week.total / week.series.length) : 0;
  const returningPct = customers.length ? Math.round((customers.filter((c) => c.orders > 1).length / customers.length) * 100) : 0;

  const cards = [
    { label: "JAMI SAVDO", value: shortMoney(monthlyRevenue) + " so‘m", Icon: CircleDollarSign, tone: "terra" },
    { label: "O‘RTACHA KUNLIK (7 kun)", value: shortMoney(dailyAverage) + " so‘m", Icon: CalendarDays, tone: "olive" },
    { label: "QAYTGAN MIJOZLAR", value: `${returningPct}%`, Icon: Repeat, tone: "gold" },
    { label: "FAOL MIJOZLAR", value: String(customers.length), Icon: TrendingUp, tone: "ink" },
  ];

  const maxWeek = Math.max(1, ...week.series.map((d) => d.value));

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">BIZNES TAHLILI</div>
          <h1>Hisobotlar <span className="dot">.</span></h1>
          <p>Savdo dinamikasi va to‘lov taqsimoti — haqiqiy buyurtmalar asosida.</p>
        </div>
        <div className="page-head-actions"><button className="btn btn-ghost" onClick={() => exportOrdersCsv(liveOrders)}><Download size={15} /> Yuklab olish</button></div>
      </div>

      <div className="report-cards">
        {cards.map((c) => (
          <div className="kpi-card" key={c.label}>
            <div className="kpi-top"><span className={`kpi-icon ${c.tone}`}><c.Icon size={19} /></span></div>
            <div className="kpi-label">{c.label}</div>
            <div className="kpi-value">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="report-row">
        <section className="panel panel-pad">
          <div className="panel-head"><div><h3>To‘lov usullari</h3><p>Jami buyurtmalar bo'yicha</p></div></div>
          {payments.length ? payments.map((p) => (
            <div className="pay-stat" key={p.name}>
              <div className="ps-top"><span>{p.name}</span><b>{money(p.amount)}</b></div>
              <div className="bar-track"><i className={p.cls} style={{ width: `${p.pct}%` }} /></div>
              <div className="pay-pct">{p.pct}%</div>
            </div>
          )) : <div className="live-empty">Hali to'lov yo'q.</div>}
        </section>

        <section className="panel panel-pad">
          <div className="panel-head"><div><h3>Kategoriyalar bo‘yicha</h3><p>Savdo ulushi</p></div></div>
          {categorySales.length ? categorySales.map((c) => (
            <div className="cat-stat" key={c.name}>
              <div className="cs-top"><span>{c.name}</span><b>{c.pct}%</b></div>
              <div className="bar-track"><i className="plain" style={{ width: `${c.pct}%` }} /></div>
            </div>
          )) : <div className="live-empty">Hali savdo yo'q.</div>}
        </section>
      </div>

      <div className="report-row" style={{ marginTop: 16 }}>
        <section className="panel panel-pad">
          <div className="panel-head"><div><h3>Haftalik savdo</h3><p>Kunlar bo‘yicha</p></div></div>
          <div className="rev-chart" style={{ height: 130 }}>
            {week.series.map((d, i) => <i key={i} className={d.value === maxWeek ? "peak" : ""} style={{ height: `${Math.round((d.value / maxWeek) * 100)}%` }} />)}
          </div>
          <div className="rev-days">{week.series.map((d, i) => <span key={i}>{d.day}</span>)}</div>
        </section>

        <section className="panel panel-pad">
          <div className="panel-head"><div><h3>Buyurtma turi bo‘yicha</h3><p>Savdo ulushi</p></div></div>
          {orderTypes.length ? orderTypes.map((b) => (
            <div className="branch-row" key={b.name}>
              <div className="branch-top"><b>{b.name}</b><span>{b.orders} ta · {shortMoney(b.revenue)} so‘m</span></div>
              <div className="branch-bar"><i style={{ width: `${b.share}%` }} /></div>
            </div>
          )) : <div className="live-empty">Hali savdo yo'q.</div>}
        </section>
      </div>

      {waiterStats.length > 0 && (
        <section className="panel panel-pad" style={{ marginTop: 16 }}>
          <div className="panel-head"><div><h3>Afitsantlar faoliyati</h3><p>Har bir afitsant necha mijozga xizmat qilgani va qancha savdo qilgani</p></div></div>
          <table className="data-table" style={{ width: "100%" }}>
            <thead><tr><th>Afitsant</th><th>Mijozlar</th><th>Savdo summasi</th></tr></thead>
            <tbody>
              {waiterStats.map((w) => (
                <tr key={w.id}>
                  <td>{w.name}</td>
                  <td>{w.totalOrders} ta</td>
                  <td>{money(w.totalRevenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
