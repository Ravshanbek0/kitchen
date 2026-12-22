import { Link, NavLink, useLocation } from "react-router-dom";
import { ShoppingBag, MapPin, UserRound, House, Utensils, ClipboardList } from "lucide-react";
import { useApp } from "../context/AppContext";
import { useRestaurant } from "../context/RestaurantContext";

const nav = [
  { to: "/", label: "Bosh sahifa", shortLabel: "Bosh", icon: House, end: true },
  { to: "/menu", label: "Menyu", shortLabel: "Menyu", icon: Utensils },
  { to: "/cart", label: "Savat", shortLabel: "Savat", icon: ShoppingBag },
  { to: "/orders", label: "Buyurtmalar", shortLabel: "Buyurtma", icon: ClipboardList },
  { to: "/profile", label: "Profil", shortLabel: "Profil", icon: UserRound }
];

export default function Layout({ children }) {
  const { cartCount, address } = useApp();
  const { restaurant } = useRestaurant();
  const location = useLocation();
  const isFocusedFlow = location.pathname.startsWith("/checkout") || location.pathname.startsWith("/product/");
  const name = restaurant?.name || "QOZON";
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <div className={`app-shell${isFocusedFlow ? " app-shell-focused" : ""}`}>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label={`${name} bosh sahifa`}>
            {restaurant?.logoUrl ? <img src={restaurant.logoUrl} alt="" className="brand-mark brand-logo" /> : <span className="brand-mark">{initial}</span>}
            <span>{name}<small>ONLAYN BUYURTMA</small></span>
          </Link>
          <nav className="desktop-nav" aria-label="Asosiy navigatsiya">
            {nav.slice(0, 2).map(item => <NavLink end={item.end} key={item.to} to={item.to}>{item.label}</NavLink>)}
          </nav>
          <Link to="/address" className="location-pill">
            <MapPin size={17}/>
            <span><small>Yetkazib berish manzili</small>{address}</span>
          </Link>
          <div className="header-actions">
            <Link className="icon-button profile-shortcut" to="/profile" aria-label="Profil"><UserRound size={19}/></Link>
            <Link className="cart-button" to="/cart" aria-label={`Savat, ${cartCount} ta mahsulot`}>
              <ShoppingBag size={18}/><span>Savat</span>{cartCount > 0 && <b>{cartCount}</b>}
            </Link>
          </div>
        </div>
      </header>

      {!isFocusedFlow && <Link to="/address" className="mobile-location">
        <MapPin size={17}/>
        <span><small>Yetkazib berish manzili</small><b>{address}</b></span>
        <span className="mobile-location-change">O'zgartirish</span>
      </Link>}

      <main>{children}</main>

      <footer className="site-footer">
        <div className="footer-inner">
          <Link to="/" className="brand"><span className="brand-mark">{initial}</span><span>{name}<small>ONLAYN BUYURTMA</small></span></Link>
          <p>Yaxshi ta'm — yaxshi kayfiyatdan boshlanadi.</p>
          <span>© 2026 {name}. Barcha huquqlar himoyalangan.</span>
        </div>
      </footer>

      <nav className="bottom-nav" aria-label="Pastki navigatsiya">
        {nav.map(item => {
          const Icon = item.icon;
          return <NavLink end={item.end} key={item.to} to={item.to}>
            <span className="bottom-nav-icon"><Icon size={21} strokeWidth={1.9}/>{item.to === "/cart" && cartCount > 0 && <i>{cartCount}</i>}</span>
            <span>{item.shortLabel}</span>
          </NavLink>;
        })}
      </nav>
    </div>
  );
}
