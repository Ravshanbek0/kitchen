import React from "react";
import { Bike, Package, Utensils, Clock3, Timer, AlertCircle, ArrowRight, Check, Square, CheckSquare } from "lucide-react";

const TYPE_ICON = { "Yetkazib berish": Bike, "Olib ketish": Package, "Restoranda": Utensils };

export function canRunKitchenStage(role) {
  return role === "kitchen" || role === "restaurant_admin";
}

export function canConfirmHandover(order, role) {
  if (role === "restaurant_admin") return true;
  if (order.type === "Olib ketish") return role === "cashier";
  return false;
}

export function handoverHint(order) {
  if (order.type === "Restoranda") return "Afitsant o'z ilovasidan topshiradi";
  if (order.type === "Yetkazib berish") return "Kuryer tomonidan olinadi";
  return "Mijozga topshirish kutilmoqda";
}

export default function OrderCard({ order, column, role, onAccept, onToggleItem, onHandover }) {
  const TypeIcon = TYPE_ICON[order.type] || Utensils;
  const delayed = (column === "new" && order.elapsed > 5) || (column === "preparing" && order.elapsed > 20);
  const canAct = column === "new" || column === "preparing" ? canRunKitchenStage(role) : canConfirmHandover(order, role);

  return (
    <article className={`k-card ${delayed ? "delayed" : ""}`}>
      <div className="k-card-top">
        <b className="k-card-id">{order.id}</b>
        <span className={`k-type-tag ${order.type === "Yetkazib berish" ? "delivery" : ""}`}><TypeIcon size={18} />{order.type}</span>
      </div>
      <div className="k-card-sub">
        {order.tableNumber ? <span className="k-table">Stol {order.tableNumber}</span> : <span className="k-table muted">{order.type}</span>}
        <span className={`k-source-tag src-${order.source}`}>{order.sourceLabel}</span>
        {delayed && <span className="k-delay-tag"><AlertCircle size={15} /> Kechikmoqda</span>}
      </div>

      <div className="k-items">
        {order.items.map((item) => {
          const toggleable = column === "preparing" && canRunKitchenStage(role);
          return (
            <div
              key={item.index}
              className={`k-item-row ${item.ready ? "ready" : ""} ${toggleable ? "toggleable" : ""}`}
              onClick={toggleable ? () => onToggleItem(order, item.index, !item.ready) : undefined}
            >
              {column === "preparing" ? (item.ready ? <CheckSquare size={22} /> : <Square size={22} />) : null}
              <b>{item.qty}×</b><span>{item.name}</span>
            </div>
          );
        })}
      </div>

      {order.note && <div className="k-note"><AlertCircle size={16} />{order.note}</div>}

      <div className="k-meta">
        <span><Clock3 size={15} />{order.time}</span>
        <span className={order.elapsed > 20 ? "late" : ""}><Timer size={15} />{order.elapsed} daq.</span>
      </div>

      {column === "ready" && !canAct && <div className="k-handover-hint">{handoverHint(order)}</div>}

      {column === "new" && canAct && (
        <button className="k-action-btn new" onClick={() => onAccept(order)}>Qabul qilish <ArrowRight size={20} /></button>
      )}
      {column === "ready" && canAct && (
        <button className="k-action-btn ready" onClick={() => onHandover(order)}>Topshirish <Check size={20} /></button>
      )}
    </article>
  );
}
