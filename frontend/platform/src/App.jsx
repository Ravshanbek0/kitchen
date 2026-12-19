import React, { useEffect, useState } from "react";
import {
  AlertCircle, Building2, CheckCircle2, ClipboardList, Lock, LogOut, Package,
  Pencil, Plus, Search, ShieldCheck, Store, User as UserIcon, Users, X,
  Eye, EyeOff, Loader2,
} from "lucide-react";
import { api } from "./api";
import { getAuth, setAuth, clearAuth } from "./auth";

const money = (n) => new Intl.NumberFormat("uz-UZ").format(n || 0) + " so‘m";

function FieldIcon({ icon: Icon, label, children }) {
  return (
    <div className="field-group">
      <label>{label}</label>
      <div className="icon-input">
        <Icon size={16} />
        {children}
      </div>
    </div>
  );
}

function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await api.login(username.trim(), password);
      onLogin(res);
    } catch (err) {
      setError(err.message || "Login yoki parol noto'g'ri");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="register-screen">
      <div className="register-layout">
        <aside className="register-aside">
          <div className="register-aside-glow-a" />
          <div className="register-aside-glow-b" />
          <div className="register-aside-top">
            <div className="brand-mark">Q</div>
          </div>
          <h2>Butun platformani bir joydan boshqaring.</h2>
          <p>Yangi restoranlarni ro'yxatdan o'tkazing, ularning faoliyatini kuzating va platformani boshqaring.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Restoranlarni tasdiqlash</li>
            <li><CheckCircle2 size={16} /> Umumiy statistika</li>
            <li><CheckCircle2 size={16} /> Markazlashgan boshqaruv</li>
          </ul>
        </aside>
        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Platforma egasi kirishi</h1>
            <p className="register-sub">Yangi restoranlarni ro'yxatdan o'tkazish va boshqarish uchun kiring.</p>
            <FieldIcon icon={UserIcon} label="LOGIN">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="platform_owner" autoFocus required autoComplete="username" />
            </FieldIcon>
            <FieldIcon icon={Lock} label="PAROL">
              <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" />
              <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </FieldIcon>
            {error && <div className="form-error"><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{error}</div>}
            <button className="btn btn-primary" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
              {busy ? <><Loader2 size={17} className="spin" /> Tekshirilmoqda...</> : "Kirish"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const emptyCreateForm = {
  name: "", address: "", phone: "", accentColor: "#d85b36", logoUrl: "",
  adminUsername: "", adminPassword: "", adminDisplayName: "", adminPhone: "",
};

function CreateRestaurantModal({ onClose, onCreate }) {
  const [form, setForm] = useState(emptyCreateForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const valid = form.name.trim() && form.adminUsername.trim() && form.adminPassword.length >= 6 && form.adminDisplayName.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onCreate(form);
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div><div className="eyebrow">YANGI RESTORAN</div><h2>Restoranni ro'yxatdan o'tkazish</h2></div>
          <button type="button" className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="form-section-title">RESTORAN MA'LUMOTLARI</div>
        <div className="set-field"><label>NOMI *</label><input className="input" placeholder="Masalan: Osh Markazi" value={form.name} onChange={(e) => set("name", e.target.value)} required /></div>
        <div className="field-row">
          <div className="set-field"><label>MANZIL</label><input className="input" placeholder="Toshkent, ..." value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="set-field"><label>TELEFON</label><input className="input" placeholder="+998 90 123 45 67" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
        </div>
        <div className="field-row">
          <div className="set-field">
            <label>RANG</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input-color" type="color" value={form.accentColor} onChange={(e) => set("accentColor", e.target.value)} />
              <input className="input" value={form.accentColor} onChange={(e) => set("accentColor", e.target.value)} />
            </div>
          </div>
          <div className="set-field"><label>LOGO URL (ixtiyoriy)</label><input className="input" placeholder="https://..." value={form.logoUrl} onChange={(e) => set("logoUrl", e.target.value)} /></div>
        </div>

        <div className="form-section-title">BIRINCHI ADMIN HISOBI</div>
        <p className="form-hint">Restoran shu login/parol bilan o'z admin paneliga (QOZON ADMIN) kiradi.</p>
        <div className="field-row">
          <div className="set-field"><label>ISM FAMILIYA *</label><input className="input" placeholder="Masalan: Alisher Qosimov" value={form.adminDisplayName} onChange={(e) => set("adminDisplayName", e.target.value)} required /></div>
          <div className="set-field"><label>TELEFON</label><input className="input" placeholder="+998 90 ..." value={form.adminPhone} onChange={(e) => set("adminPhone", e.target.value)} /></div>
        </div>
        <div className="field-row">
          <div className="set-field"><label>LOGIN *</label><input className="input" placeholder="restoran_admin" value={form.adminUsername} onChange={(e) => set("adminUsername", e.target.value)} required /></div>
          <div className="set-field"><label>PAROL * (kamida 6 ta belgi)</label><input className="input" type="text" placeholder="••••••••" value={form.adminPassword} onChange={(e) => set("adminPassword", e.target.value)} required /></div>
        </div>

        {error && <div className="form-error"><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{error}</div>}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
          <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Yaratilmoqda..." : "Restoranni yaratish"}</button>
        </div>
      </form>
    </div>
  );
}

function EditRestaurantModal({ restaurant, onClose, onSave }) {
  const [form, setForm] = useState({
    name: restaurant.name, address: restaurant.address, phone: restaurant.phone,
    accentColor: restaurant.accentColor, logoUrl: restaurant.logoUrl, isActive: restaurant.isActive,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await onSave(restaurant.id, form);
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div><div className="eyebrow">TAHRIRLASH</div><h2>{restaurant.name}</h2></div>
          <button type="button" className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="set-field"><label>NOMI</label><input className="input" value={form.name} onChange={(e) => set("name", e.target.value)} required /></div>
        <div className="field-row">
          <div className="set-field"><label>MANZIL</label><input className="input" value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
          <div className="set-field"><label>TELEFON</label><input className="input" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
        </div>
        <div className="field-row">
          <div className="set-field">
            <label>RANG</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input-color" type="color" value={form.accentColor} onChange={(e) => set("accentColor", e.target.value)} />
              <input className="input" value={form.accentColor} onChange={(e) => set("accentColor", e.target.value)} />
            </div>
          </div>
          <div className="set-field"><label>LOGO URL</label><input className="input" value={form.logoUrl} onChange={(e) => set("logoUrl", e.target.value)} /></div>
        </div>
        <button type="button" className={`toggle-btn ${form.isActive ? "on" : ""}`} onClick={() => set("isActive", !form.isActive)}>
          <ShieldCheck size={14} /> {form.isActive ? "Faol — bosib to'xtatish" : "To'xtatilgan — bosib faollashtirish"}
        </button>
        {error && <div className="form-error" style={{ marginTop: 12 }}><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saqlanmoqda..." : "Saqlash"}</button>
        </div>
      </form>
    </div>
  );
}

function RestaurantCard({ restaurant: r, onToggle, onEdit }) {
  const initials = (r.name || "").trim().slice(0, 1).toUpperCase() || "Q";
  return (
    <div className={`rest-card ${r.isActive ? "" : "paused"}`}>
      <div className="rest-head">
        <div className="rest-logo" style={{ "--restaurant-color": r.accentColor }}>{initials}</div>
        <div className="rest-head-info">
          <b title={r.name}>{r.name}</b>
          <small>/{r.slug}</small>
        </div>
        <span className={`status-badge ${r.isActive ? "active" : "paused"}`}><i />{r.isActive ? "Faol" : "To'xtatilgan"}</span>
      </div>
      <div className="rest-meta">
        {r.address && <div><span>Manzil: </span>{r.address}</div>}
        {r.phone && <div><span>Tel: </span>{r.phone}</div>}
      </div>
      <div className="rest-stats">
        <div><b>{r.productsCount}</b><small>Taom</small></div>
        <div><b>{r.staffCount}</b><small>Xodim</small></div>
        <div><b>{r.ordersCount}</b><small>Buyurtma</small></div>
        <div><b>{money(r.revenueTotal).replace(" so‘m", "")}</b><small>Aylanma</small></div>
      </div>
      <div className="rest-foot">
        <button className={`toggle-btn ${r.isActive ? "on" : ""}`} onClick={() => onToggle(r)}>
          {r.isActive ? "To'xtatish" : "Faollashtirish"}
        </button>
        <div className="rest-actions">
          <button className="icon-btn" title="Tahrirlash" onClick={() => onEdit(r)}><Pencil size={15} /></button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [auth, setAuthState] = useState(getAuth);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = (msg) => setToast(msg);

  useEffect(() => {
    if (!auth) return;
    setLoading(true);
    api.listRestaurants().then(setRestaurants).catch((err) => notify(err.message)).finally(() => setLoading(false));
  }, [auth]);

  const logout = () => { clearAuth(); setAuthState(null); };

  const createRestaurant = async (form) => {
    const created = await api.createRestaurant(form);
    setRestaurants((list) => [created, ...list]);
    notify(`"${created.name}" ro'yxatga olindi — admin login: ${created.adminUsername}`);
  };

  const toggleActive = async (r) => {
    const updated = await api.updateRestaurant(r.id, { isActive: !r.isActive });
    setRestaurants((list) => list.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
    notify(`${updated.name} — ${updated.isActive ? "faollashtirildi" : "to'xtatildi"}`);
  };

  const saveEdit = async (id, form) => {
    const updated = await api.updateRestaurant(id, form);
    setRestaurants((list) => list.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)));
    notify(`${updated.name} yangilandi`);
  };

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); }} />;

  const shown = restaurants.filter((r) => r.name.toLowerCase().includes(query.toLowerCase()) || r.slug.includes(query.toLowerCase()));
  const totals = restaurants.reduce((acc, r) => ({
    active: acc.active + (r.isActive ? 1 : 0),
    staff: acc.staff + r.staffCount,
    orders: acc.orders + r.ordersCount,
    revenue: acc.revenue + r.revenueTotal,
  }), { active: 0, staff: 0, orders: 0, revenue: 0 });

  return (
    <div className="platform">
      <div className="ptop">
        <div className="ptop-brand">
          <div className="ptop-brand-mark">Q</div>
          <div><b>QOZON</b><small>PLATFORM</small></div>
        </div>
        <div className="ptop-user">
          <span className="pu-name">{auth.user.username}</span>
          <button className="ptop-logout" onClick={logout}><LogOut size={14} /> Chiqish</button>
        </div>
      </div>

      <div className="content">
        <div className="page-head">
          <div>
            <div className="eyebrow">PLATFORMA BOSHQARUVI</div>
            <h1>Restoranlar <span className="dot">.</span></h1>
            <p>Platformadagi barcha restoranlarni ko'ring, yangisini ro'yxatdan o'tkazing.</p>
          </div>
          <div className="page-head-actions">
            <button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> Yangi restoran</button>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top"><div className="kpi-icon terra"><Store size={18} /></div></div>
            <div className="kpi-label">Jami restoranlar</div>
            <div className="kpi-value">{restaurants.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top"><div className="kpi-icon olive"><ShieldCheck size={18} /></div></div>
            <div className="kpi-label">Faol restoranlar</div>
            <div className="kpi-value">{totals.active}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top"><div className="kpi-icon gold"><Users size={18} /></div></div>
            <div className="kpi-label">Jami xodimlar</div>
            <div className="kpi-value">{totals.staff}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top"><div className="kpi-icon ink"><ClipboardList size={18} /></div></div>
            <div className="kpi-label">Jami buyurtmalar</div>
            <div className="kpi-value">{totals.orders}</div>
          </div>
        </div>

        <div className="rest-toolbar">
          <div className="search-box"><Search size={16} /><input placeholder="Restoran qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          <div className="table-count">{shown.length} / {restaurants.length} restoran</div>
        </div>

        {loading ? (
          <div className="empty-state"><Building2 size={28} /><b>Yuklanmoqda...</b></div>
        ) : shown.length === 0 ? (
          <div className="empty-state">
            <Package size={28} />
            <b>{restaurants.length === 0 ? "Hali restoran yo'q" : "Hech narsa topilmadi"}</b>
            <p>{restaurants.length === 0 ? "\"Yangi restoran\" tugmasini bosib birinchi restoranni ro'yxatdan o'tkazing." : "Qidiruv so'zini o'zgartirib ko'ring."}</p>
          </div>
        ) : (
          <div className="rest-grid">
            {shown.map((r) => <RestaurantCard key={r.id} restaurant={r} onToggle={toggleActive} onEdit={setEditTarget} />)}
          </div>
        )}
      </div>

      {createOpen && <CreateRestaurantModal onClose={() => setCreateOpen(false)} onCreate={createRestaurant} />}
      {editTarget && <EditRestaurantModal restaurant={editTarget} onClose={() => setEditTarget(null)} onSave={saveEdit} />}
      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}
