import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Lock, User as UserIcon, AlertCircle, LogOut, Armchair, Users, ArrowLeft, Search,
  Plus, Minus, Trash2, Send, CheckCircle2, Clock3, ChefHat, Flame, UtensilsCrossed, Phone, AtSign,
  Eye, EyeOff, Loader2, ShieldCheck, Bell, BellOff, ArrowLeftRight, X, WifiOff, Ban, PencilLine, Star,
  Volume2, VolumeX, PackageCheck,
} from "lucide-react";
import { api } from "./api";
import { getAuth, setAuth, clearAuth, initials } from "./auth";
import { unlockSound, playOrderReadyChime } from "./sound";

const PLACEHOLDER_IMG = "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=500&q=80";
const STATUS_LABEL = { placed: "Yangi", preparing: "Tayyorlanmoqda", ready: "Tayyor", picked_up: "Oshxonadan olindi", delivered: "Berildi", cancelled: "Bekor qilindi" };
const STATUS_ICON = { placed: Clock3, preparing: Flame, ready: CheckCircle2, picked_up: PackageCheck, delivered: UtensilsCrossed, cancelled: AlertCircle };
const TABLE_STATUS_LABEL = { free: "Bo'sh", occupied: "Band", payment_requested: "Hisob so'ralgan" };
const CANCELLABLE_ROUND_STATUSES = ["placed", "preparing"];
const MUTE_KEY = "qozon_waiter_muted";

function formatMoney(value) {
  return `${new Intl.NumberFormat("uz-UZ").format(value || 0)} so'm`;
}

function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Stol qachon ochilganini ("12 daqiqa", "1 soat 5 daqiqa") o'qiladigan ko'rinishga o'tkazadi.
function elapsedLabel(sinceIso) {
  if (!sinceIso) return "";
  const minutes = Math.max(0, Math.round((Date.now() - new Date(sinceIso).getTime()) / 60000));
  if (minutes < 1) return "hozirgina";
  if (minutes < 60) return `${minutes} daqiqa`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} soat ${rest} daqiqa` : `${hours} soat`;
}

// Foydalanuvchi raqam terar ekan, uni "+998 90 123 45 67" ko'rinishiga jonli formatlaydi.
function formatUzPhone(value) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("998")) digits = digits.slice(3);
  digits = digits.slice(0, 9);
  if (!digits) return "";
  let out = "+998 " + digits.slice(0, 2);
  if (digits.length > 2) out += " " + digits.slice(2, 5);
  if (digits.length > 5) out += " " + digits.slice(5, 7);
  if (digits.length > 7) out += " " + digits.slice(7, 9);
  return out;
}

function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    unlockSound();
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
            <div className="login-brand-mark">Q</div>
          </div>
          <h2>Zalni boshqarish endi qo'lingizda.</h2>
          <p>Stolni oching, taomlarni belgilang va bitta tugma bilan oshxonaga yuboring — qolganini kassa yakunlaydi.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Stollarni real vaqtda ko'rish</li>
            <li><CheckCircle2 size={16} /> Bir necha partiyani kuzatish</li>
            <li><CheckCircle2 size={16} /> Oshxona bilan jonli aloqa</li>
          </ul>
        </aside>
        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Afitsant kirishi</h1>
            <p className="register-sub">Restoran administratori bergan login va parol bilan kiring.</p>
            <FieldIcon icon={UserIcon} label="LOGIN">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="afitsant_login" autoFocus required autoComplete="username" />
            </FieldIcon>
            <FieldIcon icon={Lock} label="PAROL">
              <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" />
              <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </FieldIcon>
            {error && <div className="login-error"><AlertCircle size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />{error}</div>}
            <button className="primary-btn" disabled={busy}>
              {busy ? <><Loader2 size={17} className="spin" /> Tekshirilmoqda...</> : "Kirish"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function FieldIcon({ icon: Icon, label, error, children }) {
  return (
    <div className="field-group">
      <label>{label}</label>
      <div className={`icon-input${error ? " has-error" : ""}`}>
        <Icon size={16} />
        {children}
      </div>
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}

// QR/taklif havolasi orqali ochiladigan ro'yxatdan o'tish sahifasi (/register/<token>).
// Ariza yuborilgach, admin "Afitsantlar" sahifasida tasdiqlamaguncha kirib bo'lmaydi.
function RegisterScreen({ token }) {
  const [invite, setInvite] = useState(null);
  const [inviteError, setInviteError] = useState("");
  const [form, setForm] = useState({ username: "", password: "", displayName: "", phone: "" });
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    api.getInvite(token).then(setInvite).catch((err) => setInviteError(err.message));
  }, [token]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const touch = (key) => setTouched((t) => ({ ...t, [key]: true }));

  const errors = useMemo(() => {
    const e = {};
    if (!form.displayName.trim()) e.displayName = "Ism familiyangizni kiriting";
    const phoneDigits = form.phone.replace(/\D/g, "").replace(/^998/, "");
    if (form.phone && phoneDigits.length < 9) e.phone = "To'liq telefon raqamini kiriting";
    if (form.username.trim().length < 3) e.username = "Kamida 3 ta belgidan iborat bo'lsin";
    if (form.password.length < 4) e.password = "Kamida 4 ta belgidan iborat bo'lsin";
    return e;
  }, [form]);
  const valid = Object.keys(errors).length === 0;

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ displayName: true, phone: true, username: true, password: true });
    if (!valid) return;
    setBusy(true); setError("");
    try {
      const res = await api.registerInvite(token, form);
      setDone(res.message || "Arizangiz yuborildi.");
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  if (inviteError) {
    return (
      <div className="register-screen">
        <div className="register-card register-status-card">
          <h1>Havola yaroqsiz</h1>
          <p className="register-sub">{inviteError} Restoran administratoridan yangi havola so'rang.</p>
        </div>
      </div>
    );
  }
  if (done) {
    return (
      <div className="register-screen">
        <div className="register-card register-status-card">
          <div className="register-done-mark"><CheckCircle2 size={28} /></div>
          <h1>Ariza yuborildi</h1>
          <p className="register-sub">{done}</p>
        </div>
      </div>
    );
  }
  if (!invite) return <div className="register-screen" />;

  return (
    <div className="register-screen">
      <div className="register-layout">
        <aside className="register-aside">
          <div className="register-aside-glow-a" />
          <div className="register-aside-glow-b" />
          <div className="register-aside-top">
            <div className="login-brand-mark">Q</div>
            <span className="role-pill">{invite.roleLabel?.toUpperCase()} TAKLIFI</span>
          </div>
          <h2>Zal jamoasiga xush kelibsiz</h2>
          <p>{invite.restaurantName} restoranining mehmonlarga xizmat ko'rsatadigan jamoasiga qo'shilyapsiz. Ma'lumotlaringizni kiriting — administrator tasdiqlashini kuting.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Stollarni real vaqtda ko'rish</li>
            <li><CheckCircle2 size={16} /> Buyurtmani bitta tugma bilan yuborish</li>
            <li><CheckCircle2 size={16} /> Oshxona bilan jonli aloqa</li>
          </ul>
        </aside>

        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Jamoaga qo'shiling</h1>
            <p className="register-sub">Ma'lumotlaringizni kiriting va administrator tasdiqlashini kuting.</p>

            <FieldIcon icon={UserIcon} label="ISM FAMILIYA" error={touched.displayName && errors.displayName}>
              <input
                name="name" autoComplete="name"
                value={form.displayName}
                onChange={(e) => set("displayName", e.target.value)}
                onBlur={() => touch("displayName")}
                placeholder="Masalan: Dilnoza Yusupova" autoFocus required
              />
            </FieldIcon>

            <FieldIcon icon={Phone} label="TELEFON (IXTIYORIY)" error={touched.phone && errors.phone}>
              <input
                name="tel" autoComplete="tel" inputMode="tel"
                value={form.phone}
                onChange={(e) => set("phone", formatUzPhone(e.target.value))}
                onBlur={() => touch("phone")}
                placeholder="+998 90 123 45 67"
              />
            </FieldIcon>

            <FieldIcon icon={AtSign} label="LOGIN" error={touched.username && errors.username}>
              <input
                name="username" autoComplete="username"
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                onBlur={() => touch("username")}
                placeholder="afitsant_login" required
              />
            </FieldIcon>

            <FieldIcon icon={Lock} label="PAROL" error={touched.password && errors.password}>
              <input
                type={showPassword ? "text" : "password"}
                name="new-password" autoComplete="new-password"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                onBlur={() => touch("password")}
                placeholder="kamida 4 ta belgi" required
              />
              <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </FieldIcon>

            {error && <div className="login-error"><AlertCircle size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />{error}</div>}

            <button className="primary-btn" disabled={busy}>
              {busy ? <><Loader2 size={17} className="spin" /> Yuborilmoqda...</> : "Ro'yxatdan o'tish"}
            </button>
            <div className="register-security-note"><ShieldCheck size={13} /> Ma'lumotlaringiz faqat shu restoran administratoriga ko'rinadi.</div>
          </form>
        </div>
      </div>
    </div>
  );
}

function TopBar({ restaurantName, waiterName, onLogout, title, onBack, muted, onToggleMute }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button className="icon-btn" onClick={onBack}><ArrowLeft size={20} /></button>
      ) : (
        <div className="brand-mini"><div className="brand-mark">{(restaurantName || "Q").charAt(0)}</div></div>
      )}
      <div className="topbar-title"><b>{title}</b><small>{restaurantName}</small></div>
      <button className="icon-btn" onClick={onToggleMute} title={muted ? "Ovozni yoqish" : "Ovozni o'chirish"}>
        {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
      </button>
      <button className="avatar-btn" onClick={onLogout} title="Tizimdan chiqish">
        <span className="avatar">{initials(waiterName)}</span>
        <LogOut size={17} />
      </button>
    </header>
  );
}

function TablesView({ tables, onOpen }) {
  const zones = Array.from(new Set(tables.map((t) => t.zone || "Zal")));
  return (
    <div className="screen">
      <div className="screen-head"><h1>Zal <span className="dot">.</span></h1><p>Stolni tanlang — bo‘sh stolga yangi buyurtma oching yoki band stolga qo‘shing.</p></div>
      {zones.map((zone) => {
        const zoneTables = tables.filter((t) => (t.zone || "Zal") === zone);
        const zoneOccupied = zoneTables.filter((t) => t.status !== "free").length;
        return (
          <div key={zone} className="zone-block">
            <div className="zone-label"><span>{zone}</span><i>{zoneOccupied}/{zoneTables.length} band</i></div>
            <div className="tables-grid">
              {zoneTables.map((t) => (
                <button className={`table-tile ${t.status}${t.assignedToMe ? " mine" : ""}${t.hasReady ? " has-ready" : ""}`} key={t.id} onClick={() => onOpen(t)}>
                  {(t.hasReady || t.assignedToMe) && (
                    <div className="tile-badges">
                      {t.hasReady && <span className="ready-badge"><CheckCircle2 size={11} /> Tayyor!</span>}
                      {t.assignedToMe && <span className="mine-badge"><Star size={11} /> Sizniki</span>}
                    </div>
                  )}
                  <div className="table-tile-top">
                    <span className="table-tile-icon"><Armchair size={20} /></span>
                    <span className={`status-pill ${t.status}`}>{TABLE_STATUS_LABEL[t.status] || t.status}</span>
                  </div>
                  <b className="table-tile-number">Stol {t.number}</b>
                  <div className="table-tile-cap"><Users size={13} /> {t.capacity} kishilik</div>
                  {t.status !== "free" && <div className="table-tile-total">{formatMoney(t.openTotal)}</div>}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {!tables.length && <div className="empty-state"><Armchair size={30} /><b>Stollar topilmadi</b><span>Administrator hali zal stollarini sozlamagan.</span></div>}
    </div>
  );
}

function TransferPicker({ freeTables, onPick, onClose }) {
  return (
    <div className="transfer-pop">
      <div className="transfer-pop-head"><b>Qaysi stolga ko‘chirish?</b><button onClick={onClose}><X size={16} /></button></div>
      {freeTables.length ? (
        <div className="transfer-pop-grid">
          {freeTables.map((t) => (
            <button key={t.id} className="transfer-pop-item" onClick={() => onPick(t.id)}>Stol {t.number}</button>
          ))}
        </div>
      ) : <div className="transfer-pop-empty">Hozircha bo‘sh stol yo‘q</div>}
    </div>
  );
}

function OrderBuilderView({
  table, freeTables, products, categories, existingOrders, cart, onAdd, onQtyChange, onItemNote,
  category, onCategoryChange, query, onQueryChange, note, onNoteChange, onSend, sending,
  onCancelRound, onRequestBill, onTransfer, onConfirmPickedUp, onConfirmServed,
}) {
  const filtered = products.filter((p) => (category === "Barchasi" || p.cat === category) && p.name.toLowerCase().includes(query.toLowerCase()));
  const cartItem = (id) => cart.find((i) => i.id === id);
  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const cartUnits = cart.reduce((sum, i) => sum + i.qty, 0);
  const existingTotal = (existingOrders || []).reduce((sum, o) => sum + o.total, 0);
  const unpaidBalance = (existingOrders || []).reduce((sum, o) => sum + Math.max(0, o.total - (o.paidAmount || 0)), 0);
  const sessionSince = existingOrders?.length ? existingOrders[existingOrders.length - 1].createdAt : null;
  const [showTransfer, setShowTransfer] = useState(false);

  return (
    <div className="order-builder">
      <section className="catalog">
        <div className="searchbox"><Search size={18} /><input placeholder="Taom yoki ichimlik qidirish..." value={query} onChange={(e) => onQueryChange(e.target.value)} /></div>
        <div className="category-row">{categories.map((c) => <button key={c} className={`category-pill ${category === c ? "selected" : ""}`} onClick={() => onCategoryChange(c)}>{c}</button>)}</div>
        <div className="product-grid">
          {filtered.map((p) => {
            const qty = cartItem(p.id)?.qty || 0;
            return (
              <button className={`product-card ${qty ? "in-cart" : ""}`} key={p.id} onClick={() => onAdd(p)}>
                <div className="product-image"><img src={p.img} alt={p.name} loading="lazy" />{qty > 0 && <span className="in-cart-badge">{qty}</span>}<span className="add-product"><Plus size={20} /></span></div>
                <div className="product-info"><div className="product-title">{p.name}</div><div className="product-price">{formatMoney(p.price)}</div></div>
              </button>
            );
          })}
        </div>
      </section>

      <aside className="order-side">
        <div className="side-head">
          <div className="side-head-top">
            <div className="eyebrow">STOL {table.number}{table.zone ? ` · ${table.zone}` : ""}</div>
            {table.status !== "free" && (
              <div className="side-head-actions">
                <button className="chip-btn" onClick={() => setShowTransfer((s) => !s)} title="Stolni almashtirish"><ArrowLeftRight size={13} /> Ko‘chirish</button>
                <button className={`chip-btn ${table.status === "payment_requested" ? "active" : ""}`} onClick={() => onRequestBill(table.status !== "payment_requested")}>
                  {table.status === "payment_requested" ? <><BellOff size={13} /> Hisobni bekor qilish</> : <><Bell size={13} /> Hisob so‘rash</>}
                </button>
              </div>
            )}
          </div>
          <h2>Yangi partiya</h2>
          {sessionSince && <div className="session-meta">Stol band bo‘lgandan beri: {elapsedLabel(sessionSince)}</div>}
          {showTransfer && (
            <TransferPicker freeTables={freeTables} onClose={() => setShowTransfer(false)} onPick={(id) => { setShowTransfer(false); onTransfer(id); }} />
          )}
        </div>

        {existingOrders?.length > 0 && (
          <div className="sent-rounds">
            <div className="section-mini-title">YUBORILGAN BUYURTMALAR</div>
            {existingOrders.map((o) => {
              const Icon = STATUS_ICON[o.status] || Clock3;
              const cancellable = CANCELLABLE_ROUND_STATUSES.includes(o.status);
              return (
                <div className="sent-round" key={o.id}>
                  <div className="sent-round-head">
                    <div className="sent-round-head-left"><b>{o.id}</b><span className={`source-badge src-${o.source}`}>{o.sourceLabel}</span></div>
                    <span className={`round-status ${o.status}`}><Icon size={12} /> {STATUS_LABEL[o.status] || o.status}</span>
                  </div>
                  {o.items.map((it, idx) => <div className="sent-round-item" key={idx}><span>{it.quantity ?? it.qty} × {it.name}</span><b>{formatMoney((it.quantity ?? it.qty) * it.price)}</b></div>)}
                  {o.note && <div className="sent-round-note">{o.note}</div>}
                  {o.status === "ready" && (
                    <button className="round-serve-btn" onClick={() => onConfirmPickedUp(o.id)}>
                      <PackageCheck size={13} /> Oshxonadan oldim
                    </button>
                  )}
                  {o.status === "picked_up" && (
                    <button className="round-serve-btn" onClick={() => onConfirmServed(o.id)}>
                      <CheckCircle2 size={13} /> Mijozga topshirish
                    </button>
                  )}
                  {cancellable && <button className="round-cancel-btn" onClick={() => onCancelRound(o.id)}><Ban size={12} /> Bu partiyani bekor qilish</button>}
                </div>
              );
            })}
            <div className="sent-round-total"><span>Jami (yuborilgan)</span><b>{formatMoney(existingTotal)}</b></div>
            {unpaidBalance > 0 && <div className="sent-round-balance"><span>To‘lanmagan qoldiq</span><b>{formatMoney(unpaidBalance)}</b></div>}
          </div>
        )}

        <div className="cart-list">
          {cart.length ? cart.map((item) => (
            <div className="cart-item" key={item.id}>
              <div className="cart-thumb"><img src={item.img} alt="" /></div>
              <div className="cart-product">
                <b>{item.name}</b><small>{formatMoney(item.price)}</small>
                <input
                  className="cart-item-note"
                  placeholder="+ Izoh (masalan: achchiq emas)"
                  value={item.note || ""}
                  onChange={(e) => onItemNote(item.id, e.target.value)}
                />
              </div>
              <div className="qty-control"><button onClick={() => onQtyChange(item.id, -1)}><Minus size={14} /></button><b>{item.qty}</b><button onClick={() => onQtyChange(item.id, 1)}><Plus size={14} /></button></div>
              <button className="remove-btn" onClick={() => onQtyChange(item.id, -item.qty)}><Trash2 size={15} /></button>
            </div>
          )) : <div className="cart-empty"><ChefHat size={26} /><b>Hali taom tanlanmadi</b><span>Chapdan taom tanlab, oshxonaga yuboring.</span></div>}
        </div>

        <div className="side-foot">
          {cart.length > 0 && (
            <div className="note-field"><PencilLine size={14} /><input placeholder="Umumiy izoh (ixtiyoriy)..." value={note} onChange={(e) => onNoteChange(e.target.value)} /></div>
          )}
          <div className="side-total"><span>{cartUnits} ta mahsulot</span><b>{formatMoney(cartTotal)}</b></div>
          <button className="primary-btn" disabled={!cart.length || sending} onClick={onSend}>
            {sending ? "Yuborilmoqda..." : <>Oshxonaga yuborish <Send size={16} /></>}
          </button>
        </div>
      </aside>
    </div>
  );
}

export default function App() {
  const registerToken = window.location.pathname.match(/^\/register\/([^/]+)/)?.[1];
  if (registerToken) return <RegisterScreen token={registerToken} />;

  const [auth, setAuthState] = useState(getAuth);
  const [rawTables, setRawTables] = useState([]);
  const [rawProducts, setRawProducts] = useState([]);
  const [activeTableId, setActiveTableId] = useState(null);
  const [tableOrders, setTableOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("Barchasi");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === "1");
  const pendingTokenRef = useRef(null);
  const readyTableIdsRef = useRef(new Set());
  const tablesFirstTickRef = useRef(true);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => { window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.listTables();
        if (cancelled) return;
        // Oshxona biror stolni "Tayyor" deb belgilasa — bu afitsant qaysi ekranda bo'lmasin
        // (Zal ro'yxatida ham, ochiq stol ichida ham) darhol bildirishnoma ko'rsin.
        if (!tablesFirstTickRef.current) {
          const prevReady = readyTableIdsRef.current;
          const newlyReady = fresh.filter((t) => t.hasReady && !prevReady.has(t.id));
          if (newlyReady.length) {
            const highlight = newlyReady.find((t) => t.assignedToMe) || newlyReady[0];
            setToast(`Stol ${highlight.number} — buyurtma tayyor! 🍽`);
            if (!muted) playOrderReadyChime();
          }
        }
        readyTableIdsRef.current = new Set(fresh.filter((t) => t.hasReady).map((t) => t.id));
        tablesFirstTickRef.current = false;
        setRawTables(fresh);
      } catch {
        /* keyingi urinishda qayta so'raladi */
      }
    };
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, muted]);

  useEffect(() => {
    if (!auth) return;
    api.listProducts().then(setRawProducts).catch(() => {});
  }, [auth]);

  useEffect(() => {
    if (!activeTableId) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.tableOrders(activeTableId);
        if (!cancelled) setTableOrders(fresh);
      } catch {
        /* jim o'tkazamiz */
      }
    };
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [activeTableId]);

  const products = useMemo(() => rawProducts.map((p) => ({
    id: p.id, name: p.name, price: p.price, cat: p.category || "Boshqa", img: p.imageUrl || PLACEHOLDER_IMG,
  })), [rawProducts]);

  const categories = useMemo(() => ["Barchasi", ...Array.from(new Set(products.map((p) => p.cat)))], [products]);

  const activeTable = activeTableId ? rawTables.find((t) => t.id === activeTableId) : null;
  const freeTables = useMemo(() => rawTables.filter((t) => t.status === "free" && t.id !== activeTableId), [rawTables, activeTableId]);

  const addToCart = (product) => setCart((current) => {
    const existing = current.find((i) => i.id === product.id);
    return existing
      ? current.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i))
      : [...current, { ...product, qty: 1, note: "" }];
  });

  const changeQuantity = (id, diff) => setCart((current) => current
    .map((i) => (i.id === id ? { ...i, qty: i.qty + diff } : i))
    .filter((i) => i.qty > 0));

  const setItemNote = (id, value) => setCart((current) => current.map((i) => (i.id === id ? { ...i, note: value } : i)));

  const openTable = (table) => {
    setActiveTableId(table.id);
    setTableOrders([]);
    setCart([]);
    setNote("");
    setCategory("Barchasi");
    setQuery("");
    pendingTokenRef.current = null;
  };

  const closeTable = () => {
    setActiveTableId(null);
    setTableOrders([]);
    setCart([]);
    setNote("");
    pendingTokenRef.current = null;
  };

  const sendRound = async () => {
    if (!cart.length || !activeTable) return;
    const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    if (!pendingTokenRef.current) pendingTokenRef.current = uid();
    const itemNotes = cart.filter((i) => i.note?.trim()).map((i) => `${i.name}: ${i.note.trim()}`).join("; ");
    const fullNote = [note.trim(), itemNotes].filter(Boolean).join(" | ");
    setSending(true);
    try {
      await api.createTableOrder({
        table: activeTable.id,
        clientToken: pendingTokenRef.current,
        items: cart.map((i) => ({ id: i.id, name: i.name, price: i.price, quantity: i.qty })),
        note: fullNote,
        subtotal, total: subtotal,
      });
      pendingTokenRef.current = null;
      setCart([]);
      setNote("");
      const [freshOrders, freshTables] = await Promise.all([api.tableOrders(activeTable.id), api.listTables()]);
      setTableOrders(freshOrders);
      setRawTables(freshTables);
      setToast(`Stol ${activeTable.number} — oshxonaga yuborildi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi — qayta urining");
    } finally {
      setSending(false);
    }
  };

  const cancelRound = async (orderId) => {
    try {
      await api.cancelOrder(orderId);
      const [freshOrders, freshTables] = await Promise.all([api.tableOrders(activeTable.id), api.listTables()]);
      setTableOrders(freshOrders);
      setRawTables(freshTables);
      setToast(`${orderId} bekor qilindi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const confirmPickedUp = async (orderId) => {
    try {
      await api.confirmPickedUp(orderId);
      const [freshOrders, freshTables] = await Promise.all([api.tableOrders(activeTable.id), api.listTables()]);
      setTableOrders(freshOrders);
      readyTableIdsRef.current = new Set(freshTables.filter((t) => t.hasReady).map((t) => t.id));
      setRawTables(freshTables);
      setToast(`${orderId} — oshxonadan olindi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const confirmServed = async (orderId) => {
    try {
      await api.confirmServed(orderId);
      const [freshOrders, freshTables] = await Promise.all([api.tableOrders(activeTable.id), api.listTables()]);
      setTableOrders(freshOrders);
      readyTableIdsRef.current = new Set(freshTables.filter((t) => t.hasReady).map((t) => t.id));
      setRawTables(freshTables);
      setToast(`${orderId} — mijozga topshirildi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const toggleMute = () => {
    unlockSound();
    setMuted((m) => {
      localStorage.setItem(MUTE_KEY, m ? "0" : "1");
      return !m;
    });
  };

  const requestBill = async (requested) => {
    try {
      await api.requestTablePayment(activeTable.id, requested);
      const fresh = await api.listTables();
      setRawTables(fresh);
      setToast(requested ? `Stol ${activeTable.number} — hisob so‘ralgan deb belgilandi` : `Stol ${activeTable.number} — belgi olib tashlandi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const transferTable = async (targetId) => {
    try {
      const result = await api.transferTable(activeTable.id, targetId);
      const fresh = await api.listTables();
      setRawTables(fresh);
      setActiveTableId(result.to);
      setToast(`Stol ${activeTable.number} → Stol ${fresh.find((t) => t.id === result.to)?.number} ga ko‘chirildi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const logout = () => { clearAuth(); setAuthState(null); };

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); }} />;

  const restaurantName = auth?.user?.restaurant?.name;
  const waiterName = auth?.user?.displayName;
  const occupied = rawTables.filter((t) => t.status !== "free").length;

  return (
    <div className="app-shell">
      <TopBar
        restaurantName={restaurantName}
        waiterName={waiterName}
        onLogout={logout}
        title={activeTable ? `Stol ${activeTable.number}` : `Zal · ${occupied} ta band`}
        onBack={activeTableId ? closeTable : null}
        muted={muted}
        onToggleMute={toggleMute}
      />
      {!online && <div className="offline-banner"><WifiOff size={14} /> Aloqa yo‘q — ma'lumotlar yangilanmayapti</div>}
      <main className="main-area">
        {activeTable ? (
          <OrderBuilderView
            table={activeTable} freeTables={freeTables} products={products} categories={categories} existingOrders={tableOrders}
            cart={cart} onAdd={addToCart} onQtyChange={changeQuantity} onItemNote={setItemNote}
            category={category} onCategoryChange={setCategory} query={query} onQueryChange={setQuery}
            note={note} onNoteChange={setNote}
            onSend={sendRound} sending={sending}
            onCancelRound={cancelRound} onRequestBill={requestBill} onTransfer={transferTable}
            onConfirmPickedUp={confirmPickedUp} onConfirmServed={confirmServed}
          />
        ) : (
          <TablesView tables={rawTables} onOpen={openTable} />
        )}
      </main>
      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}
