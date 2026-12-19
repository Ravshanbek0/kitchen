import React from "react";
import { Menu, Search, Bell, Settings } from "lucide-react";

const titles = {
  dashboard: "Boshqaruv paneli", orders: "Buyurtmalar", menu: "Menyu", tables: "Stollar",
  ombor: "Ombor", couriers: "Kuryerlar", cashiers: "Kassirlar", waiters: "Afitsantlar",
  customers: "Mijozlar", reports: "Hisobotlar", settings: "Sozlamalar",
};

function initials(name) {
  return (name || "").split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
}

export default function Topbar({ page, onMenu, onNotify, restaurantName, adminName }) {
  return (
    <header className="topbar">
      <button className="menu-btn" onClick={onMenu}><Menu size={19} /></button>
      <div className="crumb"><span>{restaurantName || "QOZON"}</span><span>/</span><b>{titles[page]}</b></div>
      <div className="top-actions">
        <div className="search-top"><Search size={16} /><input placeholder="Buyurtma, mijoz yoki taom qidirish..." /></div>
        <button className="top-btn" onClick={onNotify}><Bell size={17} /><i /></button>
        <button className="top-btn"><Settings size={17} /></button>
        <div className="top-user">{initials(adminName)}</div>
      </div>
    </header>
  );
}
