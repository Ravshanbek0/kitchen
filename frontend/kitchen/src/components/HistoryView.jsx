import React from "react";
import { History, Bike, Package, Utensils, Clock3 } from "lucide-react";

const TYPE_ICON = { "Yetkazib berish": Bike, "Olib ketish": Package, "Restoranda": Utensils };

export default function HistoryView({ orders }) {
  const completed = orders
    .filter((o) => o.status === "handed")
    .sort((a, b) => (a.rawCreatedAt < b.rawCreatedAt ? 1 : -1))
    .slice(0, 60);

  return (
    <div className="k-history">
      <div className="k-history-head"><History size={22} /><h2>Buyurtmalar tarixi</h2><span className="k-col-count">{completed.length}</span></div>
      {completed.length === 0 ? (
        <div className="k-col-empty">Hali yakunlangan buyurtma yo'q</div>
      ) : (
        <div className="k-history-list">
          {completed.map((order) => {
            const TypeIcon = TYPE_ICON[order.type] || Utensils;
            const cancelled = order.rawStatus === "cancelled";
            const pickedUp = order.rawStatus === "picked_up";
            const statusLabel = cancelled ? "Bekor qilindi" : pickedUp ? "Afitsant oldi" : "Topshirildi";
            return (
              <div className={`k-history-row ${cancelled ? "cancelled" : ""}`} key={order.id}>
                <b className="k-history-id">{order.id}</b>
                <span className="k-type-tag"><TypeIcon size={16} />{order.type}</span>
                {order.tableNumber ? <span className="k-table">Stol {order.tableNumber}</span> : null}
                <span className="k-history-items">{order.items.map((i) => `${i.qty}×${i.name}`).join(", ")}</span>
                <span className={`k-history-status ${cancelled ? "cancelled" : ""}`}>{statusLabel}</span>
                <span className="k-history-time"><Clock3 size={14} />{order.time}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
