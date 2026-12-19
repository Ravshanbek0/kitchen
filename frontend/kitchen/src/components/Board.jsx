import React from "react";
import { ClipboardList, Flame, Timer } from "lucide-react";
import OrderCard from "./OrderCard";

const COLUMNS = [
  { id: "new", label: "Yangi", Icon: ClipboardList },
  { id: "preparing", label: "Tayyorlanmoqda", Icon: Flame },
  { id: "ready", label: "Tayyor", Icon: Timer },
];

export default function Board({ orders, role, onAccept, onToggleItem, onHandover }) {
  return (
    <div className="k-board">
      {COLUMNS.map(({ id, label, Icon }) => {
        // Eng eski (eng kechikkan) buyurtmalar ustunning boshida tursin.
        const colOrders = orders.filter((o) => o.status === id).slice().sort((a, b) => b.elapsed - a.elapsed);
        return (
          <section className={`k-col k-col-${id}`} key={id}>
            <div className="k-col-head">
              <Icon size={22} /><h2>{label}</h2><span className="k-col-count">{colOrders.length}</span>
            </div>
            <div className="k-col-body">
              {colOrders.length === 0 && <div className="k-col-empty">Bo'sh</div>}
              {colOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  column={id}
                  role={role}
                  onAccept={onAccept}
                  onToggleItem={onToggleItem}
                  onHandover={onHandover}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
