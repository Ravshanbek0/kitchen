import React from "react";
import { ClipboardList, Flame, Timer, Clock3, Bike, Package, Utensils, AlertCircle, ArrowRight, Check, Square, CheckSquare, Eye } from "lucide-react";

const columns = [
  { id: "new", label: "Yangi" }, { id: "preparing", label: "Tayyorlanmoqda" },
  { id: "ready", label: "Tayyor" }, { id: "handed", label: "Yakunlandi" },
];

// Oshxona bosqichini (qabul qilish / mahsulotni tayyor belgilash) faqat oshxona xodimi yoki
// admin boshqaradi — kassir KDS'ni faqat kuzatadi (POS orqali o'qish uchun, o'zgartira olmaydi).
function canRunKitchenStage(role) {
  return role === "kitchen" || role === "restaurant_admin";
}

// Topshirish (handover) buyurtma turiga qarab boshqa xodimga tegishli: stol — afitsant (o'z
// ilovasidan), olib ketish — kassir, yetkazib berish — kuryer ilovasi (bu yerda ko'rsatilmaydi).
function canConfirmHandover(order, role) {
  if (role === "restaurant_admin") return true;
  if (order.type === "Olib ketish") return role === "cashier";
  return false;
}

function handoverHint(order) {
  if (order.type === "Restoranda") return "Afitsant o‘z ilovasidan topshiradi";
  if (order.type === "Yetkazib berish") return "Kuryer tomonidan olinadi";
  return null;
}

// "Yakunlandi" ustuni cheksiz o'smasligi uchun — faqat bugungi yakunlangan buyurtmalar
// ko'rsatiladi, eskilari "Buyurtmalar" sahifasida (to'liq tarix) qoladi.
function isToday(iso, now) {
  if (!iso) return false;
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

export default function KDSPage({ orders, role, onAdvance, onToggleItem, onDetails, time }) {
  const isCashier = role === "cashier";
  return <div className="workspace kds-workspace">
    <div className="page-heading"><div><div className="eyebrow">OSHXONA · REAL VAQT REJIMI</div><h1>Buyurtmalar oqimi <span className="heading-dot">.</span></h1><p>{isCashier ? "Oshxona ishini shu yerdan kuzatib borasiz — bosqichlarni faqat oshxona xodimi o‘zgartiradi." : "Har bir taom o‘z vaqtida va sifat bilan tayyorlanadi."}</p></div><div className="kds-heading-actions">{isCashier && <span className="view-only-pill"><Eye size={13} /> Faqat kuzatuv</span>}<span className="live-pill"><i /> Jonli kuzatuv</span></div></div>
    <div className="kds-summary">
      <div><span className="summary-icon terra"><ClipboardList size={18} /></span><div><b>{orders.filter(o => o.status === "new").length}</b><small>Yangi buyurtma</small></div></div>
      <div><span className="summary-icon olive"><Flame size={18} /></span><div><b>{orders.filter(o => o.status === "preparing").length}</b><small>Tayyorlanmoqda</small></div></div>
      <div><span className="summary-icon gold"><Timer size={18} /></span><div><b>{orders.filter(o => o.status === "ready").length}</b><small>Topshirishga tayyor</small></div></div>
      <div className="summary-update"><span className="live-dot" /> Oxirgi yangilanish: hozir</div>
    </div>
    <div className="kanban">{columns.map(column => {
      // Eng eski buyurtmalar ustunning boshida tursin — kechikkanlar birinchi ko'zga tashlansin.
      // "Yakunlandi" ustuni faqat bugungilarni ko'rsatadi, aks holda vaqt o'tgani sayin cheksiz o'sadi.
      const colOrders = orders
        .filter(o => o.status === column.id && (column.id !== "handed" || isToday(o.rawCreatedAt, time)))
        .slice().sort((a, b) => b.elapsed - a.elapsed);
      return <section className="kanban-col" key={column.id}>
      <div className="kanban-head"><div><i className={`status-dot ${column.id}`} /><h3>{column.label}</h3></div><span className="col-count">{colOrders.length}</span></div>
      <div className="kanban-cards">{colOrders.map(order => {
        const TypeIcon = order.type === "Yetkazib berish" ? Bike : order.type === "Olib ketish" ? Package : Utensils;
        const delayed = (column.id === "new" && order.elapsed > 5) || (column.id === "preparing" && order.elapsed > 20);
        const canAct = column.id === "new" ? canRunKitchenStage(role)
          : column.id === "preparing" ? canRunKitchenStage(role)
          : column.id === "ready" ? canConfirmHandover(order, role)
          : false;
        return <article className={`kds-card ${order.priority ? "priority" : ""} ${delayed ? "delayed" : ""}`} key={order.id}>
          <div className="kds-card-top"><b>{order.id}</b><span className={`order-type-tag ${order.type === "Yetkazib berish" ? "delivery" : ""}`}><TypeIcon size={12} />{order.type}</span></div>
          <div className="kds-customer"><b>{order.name}</b>{order.priority && <span className="priority-tag"><Flame size={11} /> Shoshilinch</span>}{delayed && <span className="priority-tag delayed-tag"><AlertCircle size={11} /> Kechikmoqda</span>}</div>
          <div className="kds-items">{order.items.map((item) => {
            const toggleable = column.id === "preparing" && canRunKitchenStage(role);
            return (
              <div
                key={item.index}
                className={`kds-item-row ${item.ready ? "item-ready" : ""} ${toggleable ? "toggleable" : ""}`}
                onClick={toggleable ? () => onToggleItem(order, item.index, !item.ready) : undefined}
              >
                {column.id === "preparing" ? (item.ready ? <CheckSquare size={15} /> : <Square size={15} />) : null}
                <b>{item.qty}×</b><span>{item.name}</span>
              </div>
            );
          })}</div>
          {order.note && <div className="kds-note"><AlertCircle size={13} />{order.note}</div>}
          <div className="kds-meta"><span><Clock3 size={13} />{order.time}</span><span className={order.elapsed > 20 ? "late" : ""}><Timer size={13} />{order.elapsed} daq.</span></div>
          {column.id === "ready" && !canAct && handoverHint(order) && <div className="kds-handover-hint">{handoverHint(order)}</div>}
          <div className="kds-card-actions">
            <button className="details-link" onClick={() => onDetails(order)}>Batafsil</button>
            {column.id === "new" && canAct && <button className="advance-btn new" onClick={() => onAdvance(order)}>Qabul qilish <ArrowRight size={14} /></button>}
            {column.id === "ready" && canAct && <button className="advance-btn ready" onClick={() => onAdvance(order)}>Topshirish <Check size={14} /></button>}
          </div>
        </article>;
      })}</div>
    </section>;
    })}</div>
  </div>;
}
