import React, { useEffect, useState } from "react";
import { LayoutDashboard, ClipboardList, UtensilsCrossed, Bike, ShoppingBag, Users, BarChart3, Settings, LogOut, Share2, Armchair, Boxes, Warehouse, ChefHat, UserCog, ChevronDown, ChevronRight } from "lucide-react";

const topNav = [
  { id: "dashboard", label: "Boshqaruv paneli", Icon: LayoutDashboard },
  { id: "orders", label: "Buyurtmalar", Icon: ClipboardList },
  { id: "menu", label: "Menyu", Icon: UtensilsCrossed },
  { id: "tables", label: "Stollar", Icon: Armchair },
  { id: "ombor", label: "Ombor", Icon: Boxes },
];

// Jamoa (xodimlar) sahifalari — ro'yxat uzun bo'lib, kichik ekranlarda pastki
// bo'limlar (Hisobotlar, Sozlamalar) ko'rinmay qolmasligi uchun bitta "Xodimlar"
// ochiladigan guruhiga yig'ilgan.
const staffNav = [
  { id: "waiters", label: "Afitsantlar", Icon: UtensilsCrossed },
  { id: "cashiers", label: "Kassirlar", Icon: ShoppingBag },
  { id: "warehouseKeepers", label: "Omborchilar", Icon: Warehouse },
  { id: "couriers", label: "Kuryerlar", Icon: Bike },
  { id: "kitchenStaff", label: "Oshxona xodimlari", Icon: ChefHat },
];

const bottomNav = [
  { id: "customers", label: "Mijozlar", Icon: Users },
  { id: "reports", label: "Hisobotlar", Icon: BarChart3 },
  { id: "settings", label: "Sozlamalar", Icon: Settings },
];

function initials(name) {
  return (name || "").split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();
}

export default function Sidebar({ page, onNavigate, open, onClose, newOrders, restaurantName, adminName, onLogout }) {
  const isStaffPage = staffNav.some((n) => n.id === page);
  const [staffOpen, setStaffOpen] = useState(isStaffPage);

  // Xodimlar bo'limidagi sahifaga o'tilganda guruh avtomatik ochiladi (masalan
  // sahifa qayta yuklanganda), lekin boshqa sahifaga o'tilganda o'z-o'zidan
  // yopilib qolmaydi — foydalanuvchi uni qo'lda yopmaguncha ochiq turadi.
  useEffect(() => {
    if (isStaffPage) setStaffOpen(true);
  }, [isStaffPage]);

  const renderItem = ({ id, label, Icon }) => (
    <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => { onNavigate(id); onClose(); }}>
      <Icon size={18} /><span>{label}</span>
      {id === "orders" && newOrders > 0 && <i className="count">{newOrders}</i>}
    </button>
  );

  return (
    <>
      {open && <div className="scrim" onClick={onClose} />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">{(restaurantName || "Q").charAt(0).toUpperCase()}</div>
          <div className="brand-text"><b>{restaurantName || "QOZON"}</b><small>ADMIN PANEL</small></div>
        </div>
        <div className="nav-group-label">BOSHQARUV</div>
        <nav className="nav">
          {topNav.map(renderItem)}

          <button className={`nav-item nav-group-toggle ${isStaffPage ? "active" : ""}`} onClick={() => setStaffOpen((v) => !v)}>
            <UserCog size={18} /><span>Xodimlar</span>
            {staffOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          {staffOpen && <div className="nav-subgroup">{staffNav.map(renderItem)}</div>}

          {bottomNav.map(renderItem)}
        </nav>
        <div className="sidebar-foot">
          <button className="hq-card" onClick={() => onNavigate("settings")}>
            <div className="hq-icon"><Share2 size={15} /></div>
            <div className="hq-body"><b>Mijozlar havolasi</b><small>Sozlamalar bo'limida</small></div>
            <ChevronRight size={15} className="hq-arrow" />
          </button>
          <div className="admin-user">
            <div className="avatar">{initials(adminName)}</div>
            <div className="au-info"><b>{adminName || "Administrator"}</b><small>Restoran administratori</small></div>
            <button className="au-more" onClick={onLogout} title="Tizimdan chiqish"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
    </>
  );
}
