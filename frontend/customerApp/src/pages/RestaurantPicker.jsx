import { useEffect, useState } from "react";
import { ArrowRight, MapPin, Store } from "lucide-react";
import { api } from "../api";
import { useRestaurant } from "../context/RestaurantContext";

export default function RestaurantPicker() {
  const { setActiveSlug } = useRestaurant();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.listRestaurants()
      .then(setList)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container inner-page restaurant-picker">
      <div className="page-heading">
        <div>
          <span className="eyebrow">QOZON PLATFORMASI</span>
          <h1>Restoranni tanlang</h1>
          <p>Har bir restoran o'zining menyusi va aksiyalari bilan — birini tanlab buyurtma bering.</p>
        </div>
      </div>
      {loading && <div className="empty-state"><span className="spinner" aria-hidden="true"/><p>Restoranlar yuklanmoqda...</p></div>}
      {!loading && error && <div className="empty-state"><h3>Ulanib bo'lmadi</h3><p>Backend server ishlab turganini tekshiring.</p></div>}
      {!loading && !error && (
        <div className="restaurant-grid">
          {list.map((r) => (
            <button key={r.slug} className="restaurant-card" onClick={() => setActiveSlug(r.slug)} style={{ "--card-accent": r.accentColor }}>
              <span className="restaurant-card-logo" style={{ background: r.accentColor }}>
                {r.logoUrl ? <img src={r.logoUrl} alt={r.name} /> : <Store size={22} />}
              </span>
              <b>{r.name}</b>
              {r.address && <small><MapPin size={12} /> {r.address}</small>}
              <span className="restaurant-card-cta">Menyuni ko'rish <ArrowRight size={15} /></span>
            </button>
          ))}
          {!list.length && <div className="empty-state"><h3>Hozircha faol restoran yo'q</h3></div>}
        </div>
      )}
    </div>
  );
}
