import React from "react";
import { Bell, Clock3, Wifi, WifiOff } from "lucide-react";

const pageTitles = { pos: "Kassa", kds: "Oshxona ekrani", orders: "Buyurtmalar", reports: "Hisobotlar" };

function initials(name) {
  return (name || "").split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
}

export default function Topbar({ page, time, onNotify, restaurantName, cashierName, connected = true }) {
  return (
    <header className="topbar">
      <div className="breadcrumb"><span>{restaurantName || "QOZON"}</span><span className="slash">/</span><b>{pageTitles[page]}</b></div>
      <div className="top-actions">
        <div className="connection">{connected ? <Wifi size={15} /> : <WifiOff size={15} />}<span>{connected ? "Tizim ulangan" : "Ulanish yo'q"}</span><i /></div>
        <div className="top-divider" />
        <div className="clock"><Clock3 size={16} /><b>{time.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}</b></div>
        <button className="icon-button" onClick={onNotify}><Bell size={18} /><i /></button>
        <div className="top-avatar">{initials(cashierName) || "K"}</div>
      </div>
    </header>
  );
}
