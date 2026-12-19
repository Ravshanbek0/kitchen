import React from "react";
import { Search, ClipboardList, CalendarDays, ArrowUpRight } from "lucide-react";
import { formatMoney, getOrderTotal, statusMeta } from "../data/mockData";

function dateTimeLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit" })} · ${d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}`;
}

export default function OrdersPage({ orders, query, onQueryChange, onDetails }) {
  return <div className="workspace">
    <div className="page-heading"><div><div className="eyebrow">SAVDO NAZORATI</div><h1>Barcha buyurtmalar <span className="heading-dot">.</span></h1><p>Buyurtmalar holatini kuzating va boshqaring.</p></div><div className="date-chip"><ClipboardList size={16} />{orders.length} ta buyurtma</div></div>
    <div className="table-card"><div className="table-toolbar"><div className="searchbox compact"><Search size={17} /><input placeholder="Buyurtma yoki mijozni qidirish..." value={query} onChange={e => onQueryChange(e.target.value)} /></div><span className="table-count">So‘nggi 60 kun</span></div>
      <div className="table-wrap"><table><thead><tr><th>BUYURTMA</th><th>MIJOZ</th><th>TURI</th><th>SANA · VAQT</th><th>SUMMA</th><th>HOLATI</th><th /></tr></thead><tbody>
        {orders.filter(order => (order.id + " " + order.name).toLowerCase().includes(query.toLowerCase())).map(order => <tr key={order.id}><td><b>{order.id}</b></td><td><div className="table-customer">{order.name}<small>{order.phone}</small></div></td><td>{order.type}</td><td>{dateTimeLabel(order.rawCreatedAt)}</td><td><b>{formatMoney(getOrderTotal(order))}</b></td><td><span className={`status-badge ${statusMeta[order.status].cls}`}>{statusMeta[order.status].label}</span></td><td><button className="row-action" onClick={() => onDetails(order)}>Ko‘rish <ArrowUpRight size={14} /></button></td></tr>)}
      </tbody></table></div>
    </div>
  </div>;
}
