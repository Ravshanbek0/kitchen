import React from "react";
import { BarChart3, ClipboardList, ChefHat, ShoppingBag, Armchair, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";

const navigation = [
  { id: "pos", label: "Kassa", Icon: ShoppingBag },
  { id: "tables", label: "Stollar", Icon: Armchair },
  { id: "kds", label: "Oshxona ekrani", Icon: ChefHat },
  { id: "orders", label: "Buyurtmalar", Icon: ClipboardList },
  { id: "reports", label: "Hisobotlar", Icon: BarChart3 },
];

const ROLE_LABEL = { cashier: "Kassa operatori", kitchen: "Oshxona xodimi", restaurant_admin: "Restoran admini" };

function initials(name) {
  return (name || "").split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
}

export default function Sidebar({ page, onNavigate, newOrders, occupiedTables, restaurantName, cashierName, role, onLogout, collapsed, onToggleCollapsed }) {
  const items = role === "kitchen" ? navigation.filter((n) => n.id === "kds" || n.id === "orders") : navigation;
  return (
    <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="brand">
        <div className="brand-mark">{(restaurantName || "Q").charAt(0).toUpperCase()}</div>
        {!collapsed && <div><div className="brand-name">{restaurantName || "QOZON"}<span>.</span></div><div className="brand-sub">KITCHEN & POS</div></div>}
      </div>
      <div className="side-label-row">
        {!collapsed && <div className="side-label">ISH JOYI</div>}
        <button className="sidebar-toggle" onClick={onToggleCollapsed} title={collapsed ? "Menyuni ochish" : "Menyuni yopish"}>
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>
      <nav>
        {items.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => onNavigate(id)} className={`nav-item ${page === id ? "active" : ""}`} title={collapsed ? label : undefined}>
            <Icon size={19} />
            {!collapsed && <span>{label}</span>}
            {!collapsed && id === "kds" && newOrders > 0 && <i className="nav-count">{newOrders}</i>}
            {!collapsed && id === "tables" && occupiedTables > 0 && <i className="nav-count">{occupiedTables}</i>}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        {!collapsed && (
          <div className="shift-card">
            <div className="shift-top"><span className="live-dot" /> Smena faol</div>
            <div className="shift-caption">Joriy smena</div>
          </div>
        )}
        <button className="profile-mini" onClick={onLogout} title="Tizimdan chiqish">
          <div className="avatar">{initials(cashierName)}</div>
          {!collapsed && <div className="profile-info"><b>{cashierName || "Kassir"}</b><small>{ROLE_LABEL[role] || "Xodim"}</small></div>}
          {!collapsed && <LogOut size={18} />}
        </button>
      </div>
    </aside>
  );
}
