import React, { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, X, Lock, User as UserIcon, AlertCircle, ImagePlus, Eye, EyeOff, Loader2 } from "lucide-react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import BulkAddModal from "./components/BulkAddModal";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import Menu from "./pages/Menu";
import Couriers from "./pages/Couriers";
import Cashiers from "./pages/Cashiers";
import KitchenStaff from "./pages/KitchenStaff";
import Waiters from "./pages/Waiters";
import WarehouseKeepers from "./pages/WarehouseKeepers";
import Tables from "./pages/Tables";
import Ombor from "./pages/Ombor";
import Customers from "./pages/Customers";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import { api } from "./api";
import { getAuth, setAuth, clearAuth } from "./auth";
import { computeCustomers, computeSoldByProduct } from "./selectors";
import { money } from "./data/mockData";

const emptyProductForm = { name: "", categoryId: "", price: "", oldPrice: "", weight: "", time: "", description: "", imageUrl: "" };

function ProductModal({ initial, categories, onClose, onSave }) {
  const [form, setForm] = useState(
    initial
      ? {
          name: initial.name, categoryId: initial.categoryId ?? "", price: initial.price,
          oldPrice: initial.oldPrice ?? "", weight: initial.weight ?? "", time: initial.time ?? "",
          description: initial.description ?? "", imageUrl: initial.imageUrl ?? "",
        }
      : emptyProductForm
  );
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [addedCount, setAddedCount] = useState(0);
  const nameRef = useRef(null);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const valid = form.name.trim() && Number(form.price) > 0;

  const uploadPicture = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true); setError("");
    try {
      const { url } = await api.uploadImage(file);
      set("imageUrl", url);
    } catch (err) {
      setError(err.message || "Rasm yuklashda xatolik yuz berdi");
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e, { addAnother = false } = {}) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave({
        name: form.name.trim(),
        categoryId: form.categoryId || null,
        price: Number(form.price),
        oldPrice: form.oldPrice ? Number(form.oldPrice) : null,
        weight: form.weight,
        time: form.time,
        description: form.description,
        imageUrl: form.imageUrl,
      });
      if (addAnother && !initial) {
        setAddedCount((n) => n + 1);
        setForm((f) => ({ ...emptyProductForm, categoryId: f.categoryId }));
        setBusy(false);
        requestAnimationFrame(() => nameRef.current?.focus());
      } else {
        onClose();
      }
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div><div className="eyebrow">MENYU</div><h2>{initial ? "Mahsulotni tahrirlash" : "Yangi mahsulot"}{addedCount > 0 ? ` (${addedCount} ta qo'shildi)` : ""}</h2></div>
          <button type="button" className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="set-field"><label>NOMI</label><input ref={nameRef} className="input" placeholder="Masalan: Qozon kabob" value={form.name} onChange={(e) => set("name", e.target.value)} required /></div>
        <div className="set-field">
          <label>KATEGORIYA</label>
          <select className="select" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">— tanlanmagan —</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="set-field"><label>NARXI (so‘m)</label><input className="input" type="number" min="0" placeholder="0" value={form.price} onChange={(e) => set("price", e.target.value)} required /></div>
        <div className="set-field"><label>ESKI NARX — aksiya uchun (ixtiyoriy)</label><input className="input" type="number" min="0" placeholder="" value={form.oldPrice} onChange={(e) => set("oldPrice", e.target.value)} /></div>
        <div className="set-field"><label>OG‘IRLIK/HAJM</label><input className="input" placeholder="450 g" value={form.weight} onChange={(e) => set("weight", e.target.value)} /></div>
        <div className="set-field"><label>TAYYORLANISH VAQTI</label><input className="input" placeholder="25–30 daq." value={form.time} onChange={(e) => set("time", e.target.value)} /></div>
        <div className="set-field"><label>TAVSIF</label><input className="input" placeholder="Qisqacha tavsif" value={form.description} onChange={(e) => set("description", e.target.value)} /></div>
        <div className="set-field">
          <label>RASM</label>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input className="input" placeholder="https://... (yoki rasm yuklang)" value={form.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} style={{ flex: 1 }} />
            <label className="btn btn-ghost" style={{ cursor: "pointer", whiteSpace: "nowrap" }}>
              <ImagePlus size={15} /> {uploading ? "Yuklanmoqda..." : "Yuklash"}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPicture} disabled={uploading} style={{ display: "none" }} />
            </label>
          </div>
          {form.imageUrl && <img src={form.imageUrl} alt="" style={{ marginTop: 8, width: 72, height: 72, borderRadius: 10, objectFit: "cover", border: "1px solid var(--line)" }} />}
        </div>
        {error && <div className="form-error"><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>{addedCount > 0 ? "Tugatish" : "Bekor qilish"}</button>
          {!initial && (
            <button type="button" className="btn btn-ghost" disabled={!valid || busy} onClick={(e) => submit(e, { addAnother: true })}>
              Saqlab, yana qo'shish
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Saqlash"}</button>
        </div>
      </form>
    </div>
  );
}

function CustomerProfileModal({ customer, orders, onClose }) {
  const history = orders
    .filter((o) => o.phone === customer.phone)
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="eyebrow">MIJOZ PROFILI</div><h2>{customer.name}</h2></div>
          <button type="button" className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="set-row"><div><b>Telefon</b></div><span>{customer.phone}</span></div>
        <div className="set-row"><div><b>Daraja</b></div><span className={`tier-badge ${customer.tier === "VIP" ? "vip" : customer.tier === "Doimiy" ? "doimiy" : "oddiy"}`}>{customer.tier}</span></div>
        <div className="set-row"><div><b>Jami buyurtmalar</b></div><span>{customer.orders} ta</span></div>
        <div className="set-row"><div><b>Jami sarflagan</b></div><span>{money(customer.spent)}</span></div>
        <div className="set-row"><div><b>Oxirgi buyurtma</b></div><span>{customer.last}</span></div>
        <div className="panel-head" style={{ marginTop: 14 }}><div><h3>Buyurtmalar tarixi</h3></div></div>
        <div className="table-wrap" style={{ maxHeight: 280, overflowY: "auto" }}>
          <table className="data-table">
            <thead><tr><th>ID</th><th>SANA</th><th>TURI</th><th>SUMMA</th></tr></thead>
            <tbody>
              {history.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.id}</b></td>
                  <td>{new Date(o.createdAt).toLocaleString("uz-UZ")}</td>
                  <td>{o.type}</td>
                  <td>{money(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Yopish</button></div>
      </div>
    </div>
  );
}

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
          <h2>Restoraningiz endi bir panelda.</h2>
          <p>Menyu, buyurtmalar, jamoa va hisobotlar — barchasi bitta boshqaruv paneli ichida.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Jamoani boshqarish</li>
            <li><CheckCircle2 size={16} /> Menyu va narxlarni tahrirlash</li>
            <li><CheckCircle2 size={16} /> Hisobotlar va statistika</li>
          </ul>
        </aside>
        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Restoran kirishi</h1>
            <p className="register-sub">Platforma tomonidan berilgan login va parol bilan kiring.</p>
            <FieldIcon icon={UserIcon} label="LOGIN">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="restoran_admin" autoFocus required autoComplete="username" />
            </FieldIcon>
            <FieldIcon icon={Lock} label="PAROL">
              <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" />
              <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </FieldIcon>
            {error && <div className="form-error"><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }}/>{error}</div>}
            <button className="btn btn-primary" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
              {busy ? <><Loader2 size={17} className="spin" /> Tekshirilmoqda...</> : "Kirish"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const PAGES = [
  "dashboard", "orders", "menu", "couriers", "cashiers", "kitchenStaff", "waiters",
  "warehouseKeepers", "tables", "ombor", "customers", "reports", "settings",
];

function getPageFromHash() {
  const h = window.location.hash.replace(/^#\/?/, "");
  return PAGES.includes(h) ? h : "dashboard";
}

export default function App() {
  const [auth, setAuthState] = useState(getAuth);
  // Joriy bo'lim URL hash'ida ham saqlanadi (masalan #ombor) — shunda sahifa
  // yangilansa (F5) foydalanuvchi boshqaruv panelga emas, aynan shu bo'limda qoladi.
  const [page, setPageState] = useState(getPageFromHash);
  const setPage = (next) => {
    setPageState(next);
    const hash = `#${next}`;
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  };
  useEffect(() => {
    const onHashChange = () => setPageState(getPageFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState("");

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [couriersLoading, setCouriersLoading] = useState(true);
  const [cashiers, setCashiers] = useState([]);
  const [cashiersLoading, setCashiersLoading] = useState(true);
  const [kitchenStaff, setKitchenStaff] = useState([]);
  const [kitchenStaffLoading, setKitchenStaffLoading] = useState(true);
  const [waiters, setWaiters] = useState([]);
  const [waitersLoading, setWaitersLoading] = useState(true);
  const [warehouseKeepers, setWarehouseKeepers] = useState([]);
  const [warehouseKeepersLoading, setWarehouseKeepersLoading] = useState(true);
  const [tables, setTables] = useState([]);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [ingredients, setIngredients] = useState([]);
  const [ingredientsLoading, setIngredientsLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [bulkAddOpen, setBulkAddOpen] = useState(false);
  const [liveOrders, setLiveOrders] = useState([]);
  const [liveConnected, setLiveConnected] = useState(false);
  const [restaurantSettings, setRestaurantSettings] = useState(null);
  const [customerProfile, setCustomerProfile] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = (message) => setToast(message);

  // Backend'dan (Django) buyurtmalarni muntazam so'rab, mijoz -> kuryer -> admin
  // oqimini jonli kuzatish. Yangi buyurtma yoki kuryer biriktirilishi — toast bilan.
  // Shu ro'yxat (liveOrders) endi Dashboard/Orders/Customers/Reports uchun ham yagona,
  // haqiqiy manba — boshqa joyda soxta (mock) buyurtma yo'q.
  const seenRef = useRef(new Map());
  const firstTickRef = useRef(true);
  // So'nggi 90 kunlik oyna — Hisobotlar/Mijozlar shu oraliqdagi ma'lumot bilan ishlaydi,
  // lekin har 3 soniyalik so'rov endi restoranning butun tarixini qayta yuklamaydi.
  const ordersSinceRef = useRef(new Date(Date.now() - 90 * 86400000).toISOString());
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.listOrders(ordersSinceRef.current);
        if (cancelled) return;
        const prevSeen = seenRef.current;
        const nextSeen = new Map();
        const isFirstTick = firstTickRef.current;
        fresh.forEach((o) => {
          const prev = prevSeen.get(o.id);
          if (!isFirstTick) {
            if (!prev) {
              notify(`🆕 Yangi buyurtma: ${o.id} — ${o.customerName}`);
            } else if (!prev.courierName && o.courierName) {
              notify(`${o.courierName} — ${o.id} buyurtmasini qabul qildi`);
            } else if (prev.status !== o.status && o.status === "delivered") {
              notify(`${o.id} — mijozga yetkazildi ✅`);
            }
          }
          nextSeen.set(o.id, o);
        });
        seenRef.current = nextSeen;
        firstTickRef.current = false;
        setLiveOrders(fresh);
        setLiveConnected(true);
      } catch (err) {
        setLiveConnected(false);
        if (!getAuth()) setAuthState(null);
      }
    };
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [auth]);

  useEffect(() => {
    if (!auth) return;
    setCouriersLoading(true);
    api.listCouriers().then(setCouriers).catch(() => {}).finally(() => setCouriersLoading(false));
    setCashiersLoading(true);
    api.listCashiers().then(setCashiers).catch(() => {}).finally(() => setCashiersLoading(false));
    setKitchenStaffLoading(true);
    api.listKitchenStaff().then(setKitchenStaff).catch(() => {}).finally(() => setKitchenStaffLoading(false));
    setWaitersLoading(true);
    api.listWaiters().then(setWaiters).catch(() => {}).finally(() => setWaitersLoading(false));
    setWarehouseKeepersLoading(true);
    api.listWarehouseKeepers().then(setWarehouseKeepers).catch(() => {}).finally(() => setWarehouseKeepersLoading(false));
    setTablesLoading(true);
    api.listTables().then(setTables).catch(() => {}).finally(() => setTablesLoading(false));
    api.listCategories().then(setCategories).catch(() => {});
    api.getRestaurantSettings().then(setRestaurantSettings).catch(() => {});
    loadProducts();
    loadIngredients();
  }, [auth]);

  const saveRestaurantSettings = (payload) =>
    api.updateRestaurantSettings(payload).then((fresh) => {
      setRestaurantSettings(fresh);
      notify("Sozlamalar saqlandi");
      return fresh;
    });

  const loadProducts = () => {
    setProductsLoading(true);
    return api.listProducts().then(setProducts).catch(() => {}).finally(() => setProductsLoading(false));
  };

  const loadIngredients = () => {
    setIngredientsLoading(true);
    return api.listIngredients().then(setIngredients).catch(() => {}).finally(() => setIngredientsLoading(false));
  };

  // Stollarning band/bo'sh holati (afitsant/kassa tomonidan o'zgaradi) admin panelda ham
  // jonli ko'rinishi uchun — sahifani qayta yuklamasdan, orders/ingredients kabi fonda so'raladi.
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const interval = setInterval(() => {
      api.listTables().then((list) => { if (!cancelled) setTables(list); }).catch(() => {});
    }, 4000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [auth]);

  // Omborchi "Kirim qilish" orqali zaxirani o'zgartirganda, admin panel buni
  // sahifani yangilamasdan ham ko'rishi uchun — fonda muntazam so'rab turadi
  // (liveOrders kabi), lekin yuklanish indikatorini qayta ko'rsatmaydi.
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const interval = setInterval(() => {
      api.listIngredients().then((list) => { if (!cancelled) setIngredients(list); }).catch(() => {});
    }, 5000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [auth]);

  const customers = useMemo(() => computeCustomers(liveOrders), [liveOrders]);
  const soldByProduct = useMemo(() => computeSoldByProduct(liveOrders), [liveOrders]);
  const newOrders = liveOrders.filter((o) => o.status === "placed").length;

  const saveProduct = async (data) => {
    if (modal?.product) {
      const updated = await api.updateProduct(modal.product.id, data);
      setProducts((list) => list.map((p) => (p.id === updated.id ? updated : p)));
      notify(`${updated.name} yangilandi`);
    } else {
      const created = await api.createProduct(data);
      setProducts((list) => [created, ...list]);
      notify(`${created.name} menyuga qo‘shildi`);
    }
  };

  const bulkCreateProducts = async (items) => {
    const res = await api.bulkCreateProducts(items);
    setProducts((list) => [...res.created, ...list]);
    if (res.created.length) api.listCategories().then(setCategories).catch(() => {});
    notify(
      res.skipped?.length
        ? `${res.createdCount} ta taom qo'shildi, ${res.skipped.length} tasi o'tkazib yuborildi`
        : `${res.createdCount} ta taom menyuga qo'shildi`
    );
    return res;
  };

  const toggleProduct = async (product) => {
    const updated = await api.updateProduct(product.id, { is_active: !product.is_active });
    setProducts((list) => list.map((p) => (p.id === updated.id ? updated : p)));
    notify(updated.is_active ? `${updated.name} — mavjud` : `${updated.name} — tugadi`);
  };

  const addCourier = async (form) => {
    const created = await api.createCourier(form);
    setCouriers((list) => [created, ...list]);
    notify(`${created.displayName} kuryer sifatida qo'shildi — login: ${form.username}`);
  };

  const toggleCourier = async (courier) => {
    const updated = await api.toggleCourier(courier.id, !courier.isActive);
    setCouriers((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    notify(`${updated.displayName} — ${updated.isActive ? "faollashtirildi" : "o'chirildi"}`);
  };

  const rejectCourier = async (courier) => {
    await api.rejectCourier(courier.id);
    setCouriers((list) => list.filter((c) => c.id !== courier.id));
    notify(`${courier.displayName} — arizasi rad etildi`);
  };

  const resetCourierPassword = async (courier, password) => {
    await api.resetCourierPassword(courier.id, password);
    notify(`${courier.displayName} — yangi parol o'rnatildi`);
  };

  const addCashier = async (form) => {
    const created = await api.createCashier(form);
    setCashiers((list) => [created, ...list]);
    notify(`${created.displayName} kassir sifatida qo'shildi — login: ${form.username}`);
  };

  const toggleCashier = async (cashier) => {
    const updated = await api.toggleCashier(cashier.id, !cashier.isActive);
    setCashiers((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    notify(`${updated.displayName} — ${updated.isActive ? "faollashtirildi" : "o'chirildi"}`);
  };

  const resetCashierPassword = async (cashier, password) => {
    await api.resetCashierPassword(cashier.id, password);
    notify(`${cashier.displayName} — yangi parol o'rnatildi`);
  };

  const addKitchenStaff = async (form) => {
    const created = await api.createKitchenStaff(form);
    setKitchenStaff((list) => [created, ...list]);
    notify(`${created.displayName} oshxona xodimi sifatida qo'shildi — login: ${form.username}`);
  };

  const toggleKitchenStaff = async (member) => {
    const updated = await api.toggleKitchenStaff(member.id, !member.isActive);
    setKitchenStaff((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    notify(`${updated.displayName} — ${updated.isActive ? "faollashtirildi" : "o'chirildi"}`);
  };

  const resetKitchenStaffPassword = async (member, password) => {
    await api.resetKitchenStaffPassword(member.id, password);
    notify(`${member.displayName} — yangi parol o'rnatildi`);
  };

  const addWaiter = async (form) => {
    const created = await api.createWaiter(form);
    setWaiters((list) => [created, ...list]);
    notify(`${created.displayName} afitsant sifatida qo'shildi — login: ${form.username}`);
  };

  const rejectWaiter = async (waiter) => {
    await api.rejectWaiter(waiter.id);
    setWaiters((list) => list.filter((w) => w.id !== waiter.id));
    notify(`${waiter.displayName} — arizasi rad etildi`);
  };

  const resetWaiterPassword = async (waiter, password) => {
    await api.resetWaiterPassword(waiter.id, password);
    notify(`${waiter.displayName} — yangi parol o'rnatildi`);
  };

  const addWarehouseKeeper = async (form) => {
    const created = await api.createWarehouseKeeper(form);
    setWarehouseKeepers((list) => [created, ...list]);
    notify(`${created.displayName} omborchi sifatida qo'shildi — login: ${form.username}`);
  };

  const toggleWarehouseKeeper = async (keeper) => {
    const updated = await api.toggleWarehouseKeeper(keeper.id, !keeper.isActive);
    setWarehouseKeepers((list) => list.map((k) => (k.id === updated.id ? updated : k)));
    notify(`${updated.displayName} — ${updated.isActive ? "faollashtirildi" : "o'chirildi"}`);
  };

  const rejectWarehouseKeeper = async (keeper) => {
    await api.rejectWarehouseKeeper(keeper.id);
    setWarehouseKeepers((list) => list.filter((k) => k.id !== keeper.id));
    notify(`${keeper.displayName} — arizasi rad etildi`);
  };

  const resetWarehouseKeeperPassword = async (keeper, password) => {
    await api.resetWarehouseKeeperPassword(keeper.id, password);
    notify(`${keeper.displayName} — yangi parol o'rnatildi`);
  };

  const toggleWaiter = async (waiter) => {
    const updated = await api.toggleWaiter(waiter.id, !waiter.isActive);
    setWaiters((list) => list.map((w) => (w.id === updated.id ? updated : w)));
    notify(`${updated.displayName} — ${updated.isActive ? "faollashtirildi" : "o'chirildi"}`);
  };

  // Admin ixtiyoridagi favqulodda chora — eskirib qolgan yoki hech qachon
  // topshirilmaydigan buyurtmani bekor qilish (masalan, afitsant/kuryer uzoq vaqt
  // olib ketmagan taomlar). Backend bu holatni istalgan tugallanmagan bosqichdan
  // ruxsat beradi (allaqachon yetkazilgan/bekor qilinganidan tashqari).
  const cancelOrder = async (order) => {
    const updated = await api.setOrderStatus(order.id, "cancelled");
    setLiveOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
    notify(`${order.id} — buyurtma bekor qilindi`);
  };

  // Buyurtmani oshxona/afitsant/kuryer ilovasida hech kim yakunlamay qolgan bo'lsa
  // (masalan, taom haqiqatda berilgan, lekin xodim o'z ilovasida tugmani bosmagan),
  // admin uni qolgan bosqichlar bo'ylab ketma-ket yakunlanadigan holatga olib boradi.
  // Backend (Order.advance) buni admin uchun dine_in va pickup turlarida ruxsat beradi;
  // "yetkazib berish" (delivery) buyurtmasini esa faqat kuryerning o'zi yakunlashi kerak —
  // bu holatda admin uchun yagona chora bekor qilish bo'lib qoladi.
  const ORDER_COMPLETION_CHAIN = {
    pickup: ["placed", "preparing", "ready", "delivered"],
    dine_in: ["placed", "preparing", "ready", "picked_up", "delivered"],
  };

  const completeOrder = async (order) => {
    const chain = ORDER_COMPLETION_CHAIN[order.orderType];
    const idx = chain ? chain.indexOf(order.status) : -1;
    if (!chain || idx === -1 || idx === chain.length - 1) {
      throw new Error("Bu buyurtmani admin to'g'ridan-to'g'ri yakunlay olmaydi");
    }
    let updated = order;
    for (let i = idx + 1; i < chain.length; i++) {
      updated = await api.setOrderStatus(order.id, chain[i]);
    }
    setLiveOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
    notify(`${order.id} — buyurtma yakunlandi deb belgilandi`);
  };

  const addTable = async (form) => {
    const created = await api.createTable(form);
    setTables((list) => [...list, created]);
    notify(`Stol ${created.number} qo'shildi`);
  };

  const bulkAddTables = async (form) => {
    const created = await api.bulkCreateTables(form);
    setTables((list) => [...list, ...created]);
    notify(`${created.length} ta stol qo'shildi`);
  };

  const updateTable = async (id, form) => {
    const updated = await api.updateTable(id, form);
    setTables((list) => list.map((t) => (t.id === updated.id ? updated : t)));
    notify(`Stol ${updated.number} yangilandi`);
  };

  const deleteTable = async (table) => {
    await api.deleteTable(table.id);
    setTables((list) => list.filter((t) => t.id !== table.id));
    notify(`Stol ${table.number} o'chirildi`);
  };

  const addIngredient = async (form) => {
    const created = await api.createIngredient(form);
    setIngredients((list) => [...list, created].sort((a, b) => a.name.localeCompare(b.name)));
    notify(`${created.name} omborga qo'shildi`);
  };

  const updateIngredient = async (id, form) => {
    const updated = await api.updateIngredient(id, form);
    setIngredients((list) => list.map((i) => (i.id === updated.id ? updated : i)));
    notify(`${updated.name} yangilandi`);
  };

  const deleteIngredient = async (ingredient) => {
    await api.deleteIngredient(ingredient.id);
    setIngredients((list) => list.filter((i) => i.id !== ingredient.id));
    notify(`${ingredient.name} omordan o'chirildi`);
  };

  const logout = () => { clearAuth(); setAuthState(null); };

  const renderPage = () => {
    switch (page) {
      case "orders": return <Orders liveOrders={liveOrders} liveConnected={liveConnected} onCancel={cancelOrder} onComplete={completeOrder} />;
      case "menu": return <Menu products={products} categories={categories} loading={productsLoading} onAdd={() => setModal({ mode: "add" })} onEdit={(p) => setModal({ mode: "edit", product: p })} onToggle={toggleProduct} onBulkAdd={() => setBulkAddOpen(true)} soldByProduct={soldByProduct} />;
      case "couriers": return <Couriers couriers={couriers} onToggle={toggleCourier} onAdd={addCourier} onReject={rejectCourier} onResetPassword={resetCourierPassword} loading={couriersLoading} />;
      case "cashiers": return <Cashiers cashiers={cashiers} onToggle={toggleCashier} onAdd={addCashier} onResetPassword={resetCashierPassword} loading={cashiersLoading} />;
      case "kitchenStaff": return <KitchenStaff kitchenStaff={kitchenStaff} onToggle={toggleKitchenStaff} onAdd={addKitchenStaff} onResetPassword={resetKitchenStaffPassword} loading={kitchenStaffLoading} />;
      case "waiters": return <Waiters waiters={waiters} liveOrders={liveOrders} onToggle={toggleWaiter} onAdd={addWaiter} onReject={rejectWaiter} onResetPassword={resetWaiterPassword} loading={waitersLoading} />;
      case "warehouseKeepers": return <WarehouseKeepers keepers={warehouseKeepers} onToggle={toggleWarehouseKeeper} onAdd={addWarehouseKeeper} onReject={rejectWarehouseKeeper} onResetPassword={resetWarehouseKeeperPassword} loading={warehouseKeepersLoading} />;
      case "tables": return <Tables tables={tables} onAdd={addTable} onBulkAdd={bulkAddTables} onUpdate={updateTable} onDelete={deleteTable} loading={tablesLoading} />;
      case "ombor": return <Ombor ingredients={ingredients} onAddIngredient={addIngredient} onUpdateIngredient={updateIngredient} onDeleteIngredient={deleteIngredient} onRefreshIngredients={loadIngredients} loading={ingredientsLoading} notify={notify} />;
      case "customers": return <Customers customers={customers} onView={setCustomerProfile} />;
      case "reports": return <Reports liveOrders={liveOrders} products={products} waiters={waiters} />;
      case "settings": return <Settings onSave={saveRestaurantSettings} notify={notify} restaurant={auth?.user?.restaurant} settings={restaurantSettings} />;
      default: return <Dashboard liveOrders={liveOrders} products={products} couriers={couriers} onGo={setPage} />;
    }
  };

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); }} />;

  return (
    <div className="admin">
      <Sidebar
        page={page} onNavigate={setPage} open={menuOpen} onClose={() => setMenuOpen(false)}
        newOrders={newOrders} restaurantName={auth.user.restaurant?.name} adminName={auth.user.displayName} onLogout={logout}
      />
      <main className="main">
        <Topbar page={page} onMenu={() => setMenuOpen(true)} onNotify={() => notify("Hozircha yangi bildirishnoma yo‘q")} restaurantName={auth.user.restaurant?.name} adminName={auth.user.displayName} />
        <div className="content">{renderPage()}</div>
      </main>

      {modal && <ProductModal initial={modal.product} categories={categories} onClose={() => setModal(null)} onSave={saveProduct} />}
      {bulkAddOpen && <BulkAddModal categories={categories} onClose={() => setBulkAddOpen(false)} onSubmit={bulkCreateProducts} />}
      {customerProfile && <CustomerProfileModal customer={customerProfile} orders={liveOrders} onClose={() => setCustomerProfile(null)} />}
      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}
