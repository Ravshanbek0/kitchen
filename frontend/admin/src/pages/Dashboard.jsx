import React, { useMemo } from "react";
import { CircleDollarSign, ShoppingBag, Receipt, Bike, TrendingUp, ChevronRight, CalendarDays } from "lucide-react";
import { money, shortMoney, liveStatusMeta } from "../data/mockData";
import { computeOrderTypeBreakdown, computeTodayStats, computeTopProducts, computeWeeklyRevenue } from "../selectors";

const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

export default function Dashboard({ liveOrders, products, couriers, onGo }) {
  const todayLabel = useMemo(() => {
    const now = new Date();
    return `${now.getDate()}-${UZ_MONTHS[now.getMonth()]}`;
  }, []);
  const today = useMemo(() => computeTodayStats(liveOrders), [liveOrders]);
  const week = useMemo(() => computeWeeklyRevenue(liveOrders), [liveOrders]);
  const topProducts = useMemo(() => computeTopProducts(liveOrders, products, 5), [liveOrders, products]);
  const orderTypes = useMemo(() => computeOrderTypeBreakdown(liveOrders), [liveOrders]);
  const recentOrders = liveOrders.slice(0, 5);

  const activeCouriers = couriers.filter((c) => c.isActive).length;
  const maxWeek = Math.max(1, ...week.series.map((d) => d.value));
  const maxSold = Math.max(1, ...topProducts.map((p) => p.sold));

  const kpis = [
    { label: "Bugungi savdo", value: shortMoney(today.revenue), unit: "so‘m", Icon: CircleDollarSign, tone: "terra", sub: "bugun to'langan buyurtmalar" },
    { label: "Buyurtmalar", value: String(today.count), unit: "ta", Icon: ShoppingBag, tone: "olive", sub: "bugun qabul qilingan" },
    { label: "O‘rtacha chek", value: shortMoney(today.avgCheck), unit: "so‘m", Icon: Receipt, tone: "gold", sub: "har bir buyurtma" },
    { label: "Faol kuryerlar", value: `${activeCouriers}/${couriers.length}`, unit: "", Icon: Bike, tone: "ink", sub: "ishga tayyor" },
  ];

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">UMUMIY KO‘RINISH</div>
          <h1>Boshqaruv paneli <span className="dot">.</span></h1>
          <p>Restoraningizning bugungi ko‘rsatkichlari.</p>
        </div>
        <div className="chip-date"><CalendarDays size={15} /> Bugun, {todayLabel}</div>
      </div>

      <div className="kpi-grid">
        {kpis.map((k) => (
          <div className="kpi-card" key={k.label}>
            <div className="kpi-top">
              <span className={`kpi-icon ${k.tone}`}><k.Icon size={19} /></span>
            </div>
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value">{k.value}<em>{k.unit}</em></div>
            <span className="kpi-sub">{k.sub}</span>
          </div>
        ))}
      </div>

      <div className="dash-grid">
        <div style={{ display: "grid", gap: 16 }}>
          <section className="revenue-card">
            <div className="rev-top">
              <div><div className="eyebrow">HAFTALIK SAVDO</div><div className="rev-value">{money(week.total)}</div></div>
            </div>
            <div className="rev-chart">
              {week.series.map((d, i) => <i key={i} className={d.value === maxWeek ? "peak" : ""} style={{ height: `${Math.round((d.value / maxWeek) * 100)}%` }} />)}
            </div>
            <div className="rev-days">{week.series.map((d, i) => <span key={i}>{d.day}</span>)}</div>
          </section>

          <section className="table-card">
            <div className="table-toolbar">
              <h3 style={{ font: "800 14px 'Bricolage Grotesque',sans-serif" }}>So‘nggi buyurtmalar</h3>
              <button className="panel-link" onClick={() => onGo("orders")}>Barchasi <ChevronRight size={14} /></button>
            </div>
            <div className="table-wrap">
              {recentOrders.length ? (
                <table className="data-table">
                  <thead><tr><th>BUYURTMA</th><th>MIJOZ</th><th>HOLAT</th><th>SUMMA</th></tr></thead>
                  <tbody>
                    {recentOrders.map((o) => {
                      const meta = liveStatusMeta[o.status] || { label: o.status, cls: "new" };
                      return (
                        <tr key={o.id}>
                          <td><b>{o.id}</b></td>
                          <td>{o.customerName}</td>
                          <td><span className={`status-badge ${meta.cls}`}><i />{meta.label}</span></td>
                          <td><b>{money(o.total)}</b></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="live-empty">Hali buyurtma yo'q.</div>
              )}
            </div>
          </section>
        </div>

        <div style={{ display: "grid", gap: 16 }}>
          <section className="panel panel-pad">
            <div className="panel-head"><div><h3>Eng ko‘p sotilgan</h3><p>Hozirgacha jami</p></div></div>
            {topProducts.length ? topProducts.map((row, i) => (
              <div className="tp-row" key={row.product.id}>
                <span className="tp-rank">{i + 1}</span>
                <img className="tp-img" src={row.product.imageUrl} alt={row.product.name} loading="lazy" />
                <div className="tp-info"><b>{row.product.name}</b><div className="tp-bar"><i style={{ width: `${Math.round((row.sold / maxSold) * 100)}%` }} /></div></div>
                <div className="tp-sold">{row.sold}<small>porsiya</small></div>
              </div>
            )) : <div className="live-empty">Hali savdo yo'q.</div>}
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
      </div>
    </div>
  );
}
