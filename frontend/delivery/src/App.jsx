import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard, ClipboardList, Wallet, UserRound, Bike, MapPin, Clock3,
  ChevronRight, ChevronLeft, Bell, Menu, X, Check, Phone, MessageCircle,
  Navigation, Package, CircleDollarSign, TrendingUp, CalendarDays, Star,
  Power, Search, SlidersHorizontal, ArrowUpRight, ArrowDownLeft, Banknote,
  CreditCard, CheckCircle2, CircleHelp, Settings, LogOut, ShieldCheck,
  Timer, Route, Utensils, MoreHorizontal, LocateFixed, MapPinned, BadgeCheck,
  AlertCircle, Home, ListFilter, HandCoins, Smartphone, WifiOff, Lock, User as UserIcon, AtSign,
  Eye, EyeOff, Loader2,
} from "lucide-react";
import { api } from "./api";
import { getAuth, setAuth, clearAuth, initials } from "./auth";

const money = n => new Intl.NumberFormat("uz-UZ").format(n) + " so'm";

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

// Haqiqiy geo-ma'lumot yo'q (demo) — buyurtma id'sidan barqaror "taxminiy" raqam chiqaramiz,
// shu bo'yicha ekran har safar bir xil masofa/vaqtni ko'rsatadi (tasodifiy chayqalmaydi).
function pseudo(seed, min, max) {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return min + (hash % Math.round((max - min) * 10)) / 10;
}

const PAYMENT_LABEL = {
  cash: "Naqd pul",
  click: "Click orqali to'langan",
  payme: "Payme orqali to'langan",
};
const STATUS_LABEL = {
  placed: "Yangi buyurtma",
  preparing: "Oshxonada tayyorlanmoqda",
  ready: "Olib ketishga tayyor",
  accepted: "Olib ketish",
  on_the_way: "Yo'lda",
  delivered: "Yetkazildi",
  cancelled: "Bekor qilindi",
};
// Mijoz -> oshxona qabul qiladi (PLACED -> PREPARING) -> shundan keyingina kuryerga "yangi"
// sifatida ko'rinadi. Hali oshxona qo'l urmagan (PLACED) buyurtma backend'dan kuryerga umuman
// qaytarilmaydi, shuning uchun bu yerda "placed" yo'q — oshxona tayyorlashni boshlagach, kuryer
// buni oldindan tanlab, taom tayyor bo'lgunga qadar restoranga yetib borishi mumkin.
const COURIER_OPEN_STATUSES = ["preparing", "ready"];

function toViewOrder(o) {
  const distance = pseudo(o.id + "d", 1.2, 4.8).toFixed(1) + " km";
  const eta = Math.round(pseudo(o.id + "t", 10, 26));
  return {
    id: o.id,
    status: o.status,
    kind: "Yetkazib berish",
    customer: o.customerName,
    phone: o.phone,
    address: o.address || "—",
    place: `${o.restaurantName || "Restoran"} — Markaziy filial`,
    distance,
    time: `${eta} daqiqa`,
    amount: o.total,
    payment: PAYMENT_LABEL[o.paymentMethod] || o.paymentMethod,
    items: (o.items || []).map(i => `${i.name} — ${i.quantity ?? i.qty ?? 1} dona`),
    created: o.createdAt ? new Date(o.createdAt).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }) : "—",
    note: o.note || "",
    courierId: o.courierId,
    courierName: o.courierName,
  };
}

function MapPreview({ compact = false, route = true }) {
  return <div className={`map-preview ${compact ? "map-compact" : ""}`}>
    <div className="map-grid"></div>
    <div className="map-water"></div>
    <div className="map-park"></div>
    <div className="street street-a"></div><div className="street street-b"></div>
    <div className="street street-c"></div><div className="street street-d"></div>
    <div className="street street-e"></div><div className="street street-f"></div>
    {route && <svg className="route-line" viewBox="0 0 500 260" preserveAspectRatio="none"><path d="M90 205 C145 195 142 120 215 125 S300 75 365 92" /></svg>}
    <div className="map-pin pin-start"><Utensils size={14}/></div>
    {route && <div className="map-pin pin-end"><MapPin size={15}/></div>}
    <div className="map-label label-one">Markaziy filial</div>
    {route && <div className="map-label label-two">Manzil</div>}
    <button className="map-locate" aria-label="Joylashuv"><LocateFixed size={17}/></button>
    {!compact && <div className="map-distance"><Route size={14}/> 2.4 km <span>·</span> 12 daqiqa</div>}
  </div>;
}

function Brand({ name }) {
  return <div className="brand"><div className="brand-mark"><Bike size={22}/></div><div><b>{name || "qozon"}</b><small>COURIER PARTNER</small></div></div>;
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
            <div className="brand-mark"><Bike size={20} /></div>
          </div>
          <h2>Yo'lda ham, yetkazganda ham — bir ilova.</h2>
          <p>Yangi buyurtmalarni qabul qiling, marshrutni ko'ring va daromadingizni kuzating.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Jonli xarita va marshrut</li>
            <li><CheckCircle2 size={16} /> Kunlik daromad hisoboti</li>
            <li><CheckCircle2 size={16} /> Bitta tugma bilan yetkazish</li>
          </ul>
        </aside>
        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Kuryer kirishi</h1>
            <p className="register-sub">Restoraningiz sizga bergan login va parol bilan kiring.</p>
            <FieldIcon icon={UserIcon} label="Login">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="kuryer_login" autoFocus required autoComplete="username" />
            </FieldIcon>
            <FieldIcon icon={Lock} label="Parol">
              <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" />
              <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </FieldIcon>
            {error && <div className="login-error"><AlertCircle size={15}/> {error}</div>}
            <button className="primary-action" disabled={busy}>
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
// Ariza yuborilgach, admin "Kuryerlar" sahifasida tasdiqlamaguncha kirib bo'lmaydi.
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
            <div className="brand-mark"><Bike size={20} /></div>
            <span className="role-pill">{invite.roleLabel?.toUpperCase()} TAKLIFI</span>
          </div>
          <h2>Yetkazish jamoasiga xush kelibsiz</h2>
          <p>{invite.restaurantName} restoranining buyurtmalarini mijozlarga yetkazadigan jamoaga qo'shilyapsiz. Ma'lumotlaringizni kiriting — administrator tasdiqlashini kuting.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Jonli xarita va marshrut</li>
            <li><CheckCircle2 size={16} /> Kunlik daromad hisoboti</li>
            <li><CheckCircle2 size={16} /> Bitta tugma bilan yetkazish</li>
          </ul>
        </aside>

        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Jamoaga qo'shiling</h1>
            <p className="register-sub">Ma'lumotlaringizni kiriting va administrator tasdiqlashini kuting.</p>

            <FieldIcon icon={UserIcon} label="Ism familiya" error={touched.displayName && errors.displayName}>
              <input
                name="name" autoComplete="name"
                value={form.displayName}
                onChange={(e) => set("displayName", e.target.value)}
                onBlur={() => touch("displayName")}
                placeholder="Masalan: Akmal Karimov" autoFocus required
              />
            </FieldIcon>

            <FieldIcon icon={Phone} label="Telefon (ixtiyoriy)" error={touched.phone && errors.phone}>
              <input
                name="tel" autoComplete="tel" inputMode="tel"
                value={form.phone}
                onChange={(e) => set("phone", formatUzPhone(e.target.value))}
                onBlur={() => touch("phone")}
                placeholder="+998 90 123 45 67"
              />
            </FieldIcon>

            <FieldIcon icon={AtSign} label="Login" error={touched.username && errors.username}>
              <input
                name="username" autoComplete="username"
                value={form.username}
                onChange={(e) => set("username", e.target.value)}
                onBlur={() => touch("username")}
                placeholder="kuryer_login" required
              />
            </FieldIcon>

            <FieldIcon icon={Lock} label="Parol" error={touched.password && errors.password}>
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

            {error && <div className="login-error"><AlertCircle size={15}/> {error}</div>}

            <button className="primary-action" disabled={busy}>
              {busy ? <><Loader2 size={17} className="spin" /> Yuborilmoqda...</> : "Ro'yxatdan o'tish"}
            </button>
            <div className="register-security-note"><ShieldCheck size={13} /> Ma'lumotlaringiz faqat shu restoran administratoriga ko'rinadi.</div>
          </form>
        </div>
      </div>
    </div>
  );
}

function App() {
  const registerToken = window.location.pathname.match(/^\/register\/([^/]+)/)?.[1];
  if (registerToken) return <RegisterScreen token={registerToken} />;

  const [auth, setAuthState] = useState(getAuth);
  const courier = auth?.user;
  const [page, setPage] = useState("dashboard");
  const [online, setOnline] = useState(true);
  const [orders, setOrders] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState("Barchasi");
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState("");

  const notify = (msg) => { setToast(msg); window.clearTimeout(window.__qtoast); window.__qtoast = window.setTimeout(() => setToast(""), 2600); };

  // Backend'dan buyurtmalarni muntazam so'rab turish — "jonli" oqim (socket o'rniga oddiy polling).
  const pollRef = useRef(null);
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.listOrders();
        if (!cancelled) { setOrders(fresh); setLoaded(true); }
      } catch (err) {
        if (!cancelled && !getAuth()) setAuthState(null);
      }
    };
    tick();
    pollRef.current = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(pollRef.current); };
  }, [auth]);

  const viewOrders = useMemo(() => orders.filter(o => o.orderType === "delivery").map(toViewOrder), [orders]);
  const incoming = online ? viewOrders.filter(o => COURIER_OPEN_STATUSES.includes(o.status)) : [];
  const mine = viewOrders.filter(o => o.courierId === courier?.id && ["accepted", "on_the_way"].includes(o.status));
  const visible = [...incoming, ...mine];
  const selected = viewOrders.find(o => o.id === selectedId) || null;

  const todayEarned = useMemo(() => {
    const todayKey = new Date().toDateString();
    return orders
      .filter(o => o.orderType === "delivery" && o.status === "delivered" && o.courierId === courier?.id)
      .filter(o => o.deliveredAt && new Date(o.deliveredAt).toDateString() === todayKey)
      .reduce((sum, o) => sum + (o.deliveryFee || 0), 0);
  }, [orders, courier?.id]);

  const acceptOrder = async (order) => {
    try {
      const updated = await api.acceptOrder(order.id);
      setOrders((cur) => cur.map((o) => (o.id === updated.id ? updated : o)));
      setSelectedId(updated.id);
      notify("Buyurtma qabul qilindi — restoranga boring");
    } catch (err) { notify(err.message || "Xatolik yuz berdi"); }
  };
  const declineOrder = async (order) => {
    try {
      await api.declineOrder(order.id);
      setOrders((cur) => cur.filter((o) => o.id !== order.id));
      setPage("orders");
      notify("Buyurtma rad etildi — boshqa kuryerlarga ochiq qoldi");
    } catch (err) { notify(err.message || "Xatolik yuz berdi"); }
  };
  const advanceOrder = async (order, nextStatus) => {
    try {
      const updated = await api.setOrderStatus(order.id, nextStatus);
      setOrders((cur) => cur.map((o) => (o.id === updated.id ? updated : o)));
      notify(nextStatus === "on_the_way" ? "Buyurtma yetkazish jarayoniga o'tdi" : "Buyurtma yetkazildi!");
    } catch (err) { notify(err.message || "Xatolik yuz berdi"); }
  };
  const logout = () => { clearAuth(); setAuthState(null); };
  const openOrder = (order) => { setSelectedId(order.id); setPage("order"); };
  const filteredOrders = useMemo(() => visible.filter(o => {
    const matchesTab = tab === "Barchasi" || (tab === "Yangi" && COURIER_OPEN_STATUSES.includes(o.status)) || (tab === "Faol" && ["accepted", "on_the_way"].includes(o.status));
    const q = search.toLowerCase();
    return matchesTab && `${o.id} ${o.customer} ${o.address}`.toLowerCase().includes(q);
  }), [visible, tab, search]);

  const nav = [
    { id: "dashboard", label: "Bosh sahifa", icon: LayoutDashboard },
    { id: "orders", label: "Buyurtmalar", icon: ClipboardList, count: incoming.length },
    { id: "earnings", label: "Daromad", icon: Wallet },
    { id: "profile", label: "Profil", icon: UserRound }
  ];

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); }}/>;

  return <div className="app">
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-top"><Brand name={courier.restaurant?.name}/><button className="close-menu" onClick={() => setMenuOpen(false)}><X/></button></div>
      <div className="courier-mini">
        <div className="avatar">{initials(courier.displayName)}</div><div><b>{courier.displayName}</b><small><span className="online-dot"/> {online ? "Ishda" : "Offline"}</small></div><MoreHorizontal size={18}/>
      </div>
      <div className="nav-caption">ISH JARAYONI</div>
      <nav className="side-nav">{nav.map(item => <button key={item.id} className={page === item.id || (page === "order" && item.id === "orders") ? "active" : ""} onClick={() => {setPage(item.id);setMenuOpen(false);}}><item.icon size={19}/><span>{item.label}</span>{item.count > 0 && <i>{item.count}</i>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="support-card"><div className="support-icon"><CircleHelp size={18}/></div><b>Yordam kerakmi?</b><p>Operatorimiz bilan bog'laning</p><button onClick={() => notify("Operator bilan bog'lanish: +998 71 200 00 00")}>Yordam markazi <ChevronRight size={14}/></button></div>
        <button className="side-logout" onClick={logout}><LogOut size={17}/> Tizimdan chiqish</button>
        <small className="version">Qozon Courier · v1.1.0</small>
      </div>
    </aside>
    {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)}></div>}
    <main className="main">
      <header className="topbar">
        <button className="mobile-menu-btn" onClick={() => setMenuOpen(true)}><Menu/></button>
        <div className="crumb"><span>{courier.restaurant?.name || "Qozon Courier"}</span><ChevronRight size={14}/><b>{page === "dashboard" ? "Bosh sahifa" : page === "orders" || page === "order" ? "Buyurtmalar" : page === "earnings" ? "Daromad" : "Profil"}</b></div>
        <div className="top-actions">{!loaded && <span className="today"><WifiOff size={14}/> Backend'ga ulanmoqda...</span>}<div className="today"><CalendarDays size={15}/> Bugun</div><button className="notification-btn" onClick={() => notify("Hozircha yangi bildirishnomalar yo'q")}><Bell size={18}/><i/></button><div className="top-avatar">{initials(courier.displayName)}</div></div>
      </header>
      <div className="content">
        {page === "dashboard" && <Dashboard online={online} setOnline={setOnline} incoming={incoming} active={mine} todayEarned={todayEarned} openOrder={openOrder} setPage={setPage} notify={notify}/>}
        {page === "orders" && <OrdersPage orders={filteredOrders} tab={tab} setTab={setTab} search={search} setSearch={setSearch} openOrder={openOrder} online={online}/>}
        {page === "order" && selected && <OrderDetail order={selected} onBack={()=>setPage("orders")} onAccept={acceptOrder} onDecline={declineOrder} onAdvance={advanceOrder} notify={notify}/>}
        {page === "earnings" && <Earnings notify={notify}/>}
        {page === "profile" && <Profile courier={courier} online={online} setOnline={setOnline} notify={notify} onLogout={logout}/>}
      </div>
      <nav className="mobile-nav">{nav.map(item => <button key={item.id} className={page === item.id || (page === "order" && item.id === "orders") ? "active" : ""} onClick={()=>setPage(item.id)}><item.icon size={20}/>{item.count > 0 && <i>{item.count}</i>}<span>{item.label}</span></button>)}</nav>
    </main>
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function PageTitle({eyebrow, title, text, right}) {
  return <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{text && <p>{text}</p>}</div>{right}</div>;
}
function Dashboard({online,setOnline,incoming,active,todayEarned,openOrder,setPage,notify}) {
  return <div className="dashboard">
    <PageTitle eyebrow="BUGUNGI SMENA" title="Xayrli kun! 👋" text="Bugun ham yo'llaringiz bexatar, buyurtmalaringiz barakali bo'lsin." right={<div className={`shift-toggle ${online ? "is-online" : ""}`}><span><i/>{online ? "Ish rejimidasiz" : "Hozir offline"}</span><button onClick={()=>setOnline(!online)}>{online ? "Ishni yakunlash" : "Ishni boshlash"}</button></div>}/>
    <section className="stats-grid">
      <Stat icon={ClipboardList} label="Faol buyurtmalar" value={String(active.length)} trend="" sub="hozir sizda"/>
      <Stat icon={CircleDollarSign} label="Bugungi daromad" value={new Intl.NumberFormat("uz-UZ").format(todayEarned)} suffix="so'm" trend="" sub="bugun yetkazilganlardan"/>
      <Stat icon={Route} label="Bosib o'tilgan masofa" value="24.8" suffix="km" trend="" sub="bugun"/>
      <Stat icon={Star} label="Reytingingiz" value="4.9" trend="Top 5%" sub="mijozlar bahosi"/>
    </section>
    <div className="dashboard-grid">
      <section className="panel order-panel">
        <div className="panel-head"><div><h2>Yangi buyurtmalar</h2><p>Sizga yaqin hududdagi buyurtmalar</p></div><button className="text-btn" onClick={()=>setPage("orders")}>Barchasi <ChevronRight size={15}/></button></div>
        {!online ? <div className="empty-inline"><WifiOff size={16}/> Siz offlinesiz — yangi buyurtmalar ko'rinmaydi</div> : incoming.length ? incoming.map(o=><OrderRow key={o.id} order={o} onClick={()=>openOrder(o)}/>) : <div className="empty-inline"><CheckCircle2/> Hozircha yangi buyurtma yo'q</div>}
        <div className="panel-divider"/>
        <div className="panel-head active-head"><div><h2>Faol yetkazmalar</h2><p>Hozir bajarilayotgan buyurtmalar</p></div><span className="count-pill">{active.length} ta</span></div>
        {active.length ? active.map(o=><OrderRow key={o.id} order={o} onClick={()=>openOrder(o)}/>) : <div className="empty-inline">Faol buyurtmalar mavjud emas</div>}
      </section>
      <div className="right-stack">
        <section className="panel map-panel"><div className="panel-head"><div><h2>Hududingiz</h2><p>Yetkazib berish xaritasi</p></div><button className="icon-plain" onClick={()=>notify("Xarita demo rejimida ko'rsatilmoqda")}><MoreHorizontal/></button></div><MapPreview compact/><div className="map-foot"><span><i className="legend-dot green"/> Sizning joylashuvingiz</span><span><i className="legend-dot orange"/> Filiallar</span></div></section>
        <section className="panel goal-panel"><div className="goal-top"><div><h2>Kunlik maqsad</h2><p>15 ta buyurtma</p></div><div className="goal-number">{active.length}<span>/15</span></div></div><div className="progress"><i style={{width:`${Math.min(100, active.length/15*100)}%`}}/></div><div className="goal-bottom"><span><Check size={14}/> {Math.round(Math.min(100, active.length/15*100))}% bajarildi</span><b>Davom eting!</b></div></section>
      </div>
    </div>
  </div>;
}
function Stat({icon:Icon,label,value,suffix,trend,sub}) {
  return <div className="stat-card"><div className="stat-top"><span className="stat-icon"><Icon size={18}/></span>{trend && <span className="stat-trend"><TrendingUp size={12}/>{trend}</span>}</div><small>{label}</small><div className="stat-value">{value}<em>{suffix}</em></div><span className="stat-sub">{sub}</span></div>;
}
function OrderRow({order,onClick}) {
  return <button className="order-row" onClick={onClick}><div className="order-id"><span className="order-symbol"><Package size={17}/></span><div><b>{order.id}</b><small>{order.created} · {order.kind}</small></div></div><div className="order-destination"><b>{order.customer}</b><small><MapPin size={12}/>{order.address}</small></div><div className="order-distance"><b>{order.distance}</b><small>{order.time}</small></div><div className="order-price"><b>{money(order.amount)}</b><small>{order.payment.includes("Naqd") ? "Naqd" : "Online"}</small></div><ChevronRight className="row-chevron" size={17}/></button>;
}
function OrdersPage({orders,tab,setTab,search,setSearch,openOrder,online}) {
  return <div><PageTitle eyebrow="BUYURTMALAR MARKAZI" title="Buyurtmalar" text="Sizga biriktirilgan va bajarilayotgan buyurtmalar." right={<div className="orders-total"><b>{orders.length}</b><span>ta buyurtma</span></div>}/>
    <section className="panel list-panel"><div className="list-toolbar"><div className="tabs">{["Barchasi","Yangi","Faol"].map(t=><button key={t} className={tab===t?"selected":""} onClick={()=>setTab(t)}>{t}</button>)}</div><div className="search-wrap"><Search size={16}/><input placeholder="Buyurtma yoki mijoz..." value={search} onChange={e=>setSearch(e.target.value)}/><SlidersHorizontal size={15}/></div></div>
    {!online && tab !== "Faol" && <div className="empty-inline" style={{marginBottom:10}}><WifiOff size={15}/> Siz offlinesiz — yangi buyurtmalar ko'rinmaydi. Ishni boshlang.</div>}
    <div className="orders-table-head"><span>BUYURTMA</span><span>MIJOZ / MANZIL</span><span>MASOFA</span><span>SUMMA</span><span>HOLAT</span><span></span></div>
    {orders.map(o=><div className="table-order" key={o.id}><div className="order-id"><span className="order-symbol"><Package size={17}/></span><div><b>{o.id}</b><small>{o.created} · Bugun</small></div></div><div className="order-destination"><b>{o.customer}</b><small><MapPin size={12}/>{o.address}</small></div><div className="order-distance"><b>{o.distance}</b><small>{o.time}</small></div><div className="order-price"><b>{money(o.amount)}</b><small>{o.payment.includes("Naqd")?"Naqd":"Online"}</small></div><Status status={o.status}/><button className="row-open" onClick={()=>openOrder(o)}><ChevronRight size={17}/></button></div>)}
    {!orders.length && <div className="empty-list"><Package size={30}/><b>Buyurtmalar topilmadi</b><span>Qidiruv yoki filtrni o'zgartirib ko'ring.</span></div>}
    </section>
  </div>;
}
function Status({status}) {
  const cls = COURIER_OPEN_STATUSES.includes(status)?"new":status==="on_the_way"?"route":status==="delivered"?"done":status==="cancelled"?"cancel":"pickup";
  return <span className={`status ${cls}`}><i/>{STATUS_LABEL[status] || status}</span>;
}
function OrderDetail({order,onBack,onAccept,onDecline,onAdvance,notify}) {
  const [payment,setPayment] = useState("Naqd pul");
  const isNew=COURIER_OPEN_STATUSES.includes(order.status);
  const isPickup=order.status==="accepted";
  const isRoute=order.status==="on_the_way";
  const isDone=order.status==="delivered"||order.status==="cancelled";
  return <div className="order-detail-page">
    <button className="back-link" onClick={onBack}><ChevronLeft size={17}/> Buyurtmalarga qaytish</button>
    <PageTitle eyebrow={`BUYURTMA ${order.id}`} title={isNew?"Yangi buyurtma":isRoute?"Yetkazib berish jarayonida":isDone?"Buyurtma yakunlandi":"Buyurtmani olib ketish"} text={`${order.created} da qabul qilingan · ${order.distance} masofa`} right={<Status status={order.status}/>}/>
    <div className="detail-layout">
      <div className="detail-main">
        <section className="panel detail-map-panel"><div className="panel-head"><div><h2>Yetkazib berish yo'nalishi</h2><p>Restorandan mijoz manziligacha</p></div><span className="distance-chip"><Route size={14}/>{order.distance}</span></div><MapPreview/><div className="route-meta"><div><span className="route-icon restaurant"><Utensils size={16}/></span><div><small>OLIB KETISH JOYI</small><b>{order.place}</b></div></div><div className="route-line-dash"/><div><span className="route-icon destination"><MapPin size={16}/></span><div><small>MIJOZ MANZILI</small><b>{order.address}</b></div></div></div></section>
        <section className="panel items-panel"><div className="panel-head"><div><h2>Buyurtma tarkibi</h2><p>{order.items.length} xil mahsulot</p></div><span className="count-pill">{order.items.length} ta</span></div>{order.items.map((item,i)=><div className="item-line" key={i}><span className="food-thumb">{i===0?"🍲":i===1?"🥗":"🥤"}</span><b>{item}</b></div>)}<div className="total-line"><span>Buyurtma summasi</span><b>{money(order.amount)}</b></div><div className="payment-info"><span className="payment-mark">{order.payment.includes("Click")?<Smartphone size={17}/>:order.payment.includes("Payme")?<CreditCard size={17}/>:<Banknote size={17}/>}</span><div><small>TO'LOV USULI</small><b>{order.payment}</b></div><BadgeCheck size={17}/></div>{order.note && <div className="customer-note"><AlertCircle size={16}/><div><b>Mijoz izohi</b><span>{order.note}</span></div></div>}</section>
      </div>
      <aside className="detail-aside">
        <section className="panel customer-panel"><div className="panel-head"><div><h2>Mijoz ma'lumotlari</h2><p>Buyurtma egasi</p></div></div><div className="customer-row"><div className="customer-avatar">{order.customer.split(" ").map(x=>x[0]).join("").slice(0,2)}</div><div><b>{order.customer}</b><small>Mijoz</small></div></div><div className="contact-actions"><a href={`tel:${order.phone}`}><Phone size={16}/> Qo'ng'iroq</a><button onClick={()=>notify("Chat demo rejimida")}><MessageCircle size={16}/> Xabar</button></div></section>
        <section className="panel action-panel"><div className="panel-head"><div><h2>Keyingi qadam</h2><p>Buyurtma jarayonini boshqaring</p></div></div>
          {isNew ? <><div className="action-tip"><Timer size={17}/><span>Buyurtmani qabul qilish uchun restoran bilan bog'laning.</span></div><button className="primary-action" onClick={()=>onAccept(order)}><Check size={17}/> Buyurtmani qabul qilish</button><button className="secondary-action" onClick={()=>onDecline(order)}>Rad etish</button></>
          : isPickup ? <><div className="action-tip green-tip"><Package size={17}/><span>Restoranga boring va buyurtmani olib keting.</span></div><button className="primary-action" onClick={()=>onAdvance(order,"on_the_way")}><Bike size={18}/> Yetkazishga chiqish</button></>
          : isRoute ? <><div className="action-tip green-tip"><Navigation size={17}/><span>Mijoz manziliga yetib boring. Yetkazilgach yakunlang.</span></div><div className="payment-select"><small>MIJOZDAN TO'LOV</small><button className={payment==="Naqd pul"?"chosen":""} onClick={()=>setPayment("Naqd pul")}><Banknote size={16}/> Naqd pul {payment==="Naqd pul"&&<Check size={15}/>}</button><button className={payment==="Terminal / karta"?"chosen":""} onClick={()=>setPayment("Terminal / karta")}><CreditCard size={16}/> Terminal / karta {payment==="Terminal / karta"&&<Check size={15}/>}</button></div><button className="primary-action" onClick={()=>onAdvance(order,"delivered")}><CheckCircle2 size={17}/> Yetkazildi</button></>
          : <div className="action-tip"><CheckCircle2 size={17}/><span>Bu buyurtma {order.status==="cancelled"?"bekor qilingan":"yakunlangan"}.</span></div>}
          <div className="safety-note"><ShieldCheck size={15}/> Xavfsiz yetkazib berish qoidalariga amal qiling.</div>
        </section>
      </aside>
    </div>
  </div>;
}
function Earnings({notify}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getEarnings()
      .then((res) => { if (!cancelled) setData(res); })
      .catch((err) => { if (!cancelled) notify(err.message || "Daromadni yuklab bo'lmadi"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const today = data?.today || { amount: 0, count: 0, average: 0 };
  const hourly = data?.hourly || [];
  const maxHourly = Math.max(1, ...hourly.map(h => h.amount));
  const history = data?.history || [];

  return <div><PageTitle eyebrow="MOLIYAVIY HISOBOT" title="Daromadlarim" text="Yetkazib berishlardan tushgan daromad va bonuslaringiz." right={<button className="outline-btn" onClick={()=>notify("Hisobot bugungi kun bo'yicha")}><CalendarDays size={16}/> Bugun <ChevronRight size={14}/></button>}/>
    <div className="earnings-grid"><div className="earnings-highlight"><div className="earnings-label"><Wallet size={17}/> BUGUNGI DAROMAD</div><h2>{loading ? "..." : money(today.amount).replace(" so'm","")} <small>so'm</small></h2>{data?.changePercent != null && <div className="earnings-change"><TrendingUp size={14}/> {data.changePercent > 0 ? "+" : ""}{data.changePercent}% <span>kechagiga nisbatan</span></div>}<div className="earnings-chart">{hourly.map((h,i)=><div key={i} style={{height:`${Math.max(4, h.amount/maxHourly*100)}%`}}/>)}</div><div className="chart-days">{hourly.filter((_,i)=>i%3===0).map(h=><span key={h.hour}>{h.hour}</span>)}</div></div>
      <div className="earnings-side"><div className="stat-card"><span className="stat-icon"><Package size={18}/></span><small>Bajarilgan buyurtmalar</small><div className="stat-value">{loading ? "..." : today.count} <em>ta</em></div><span className="stat-sub">Bugun</span></div><div className="stat-card"><span className="stat-icon"><HandCoins size={18}/></span><small>O'rtacha buyurtma</small><div className="stat-value">{loading ? "..." : new Intl.NumberFormat("uz-UZ").format(today.average)} <em>so'm</em></div><span className="stat-sub">Har bir yetkazma uchun</span></div></div></div>
    <section className="panel transactions"><div className="panel-head"><div><h2>Daromadlar tarixi</h2><p>Oxirgi bajarilgan buyurtmalar</p></div></div>
      {!loading && !history.length && <div className="empty-inline">Hali yetkazilgan buyurtma yo'q</div>}
      {history.map(x=><div className="transaction-row" key={x.id}><span className="transaction-icon"><ArrowDownLeft size={17}/></span><div><b>{x.id} · Yetkazib berish</b><small>{new Date(x.deliveredAt).toLocaleString("uz-UZ",{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"})}</small></div><strong>+ {money(x.amount)}</strong></div>)}
    </section>
  </div>;
}
function Profile({courier,online,setOnline,notify,onLogout}) {
  return <div><PageTitle eyebrow="SHAXSIY KABINET" title="Mening profilim" text="Shaxsiy ma'lumotlar va ish sozlamalari."/><div className="profile-layout"><section className="panel profile-main"><div className="profile-cover"><div className="profile-avatar-large">{initials(courier.displayName)}</div><div><h2>{courier.displayName}</h2><span><BadgeCheck size={14}/> Tasdiqlangan kuryer</span></div><div className="rating-bubble"><Star size={15} fill="currentColor"/> 4.9</div></div><div className="profile-fields"><div><small>LOGIN</small><b>{courier.username}</b></div><div><small>RESTORAN</small><b>{courier.restaurant?.name || "—"}</b></div><div><small>KURYER ID</small><b>#{courier.id}</b></div><div><small>ROL</small><b>Kuryer</b></div></div><button className="outline-btn edit-profile" onClick={()=>notify("Profilni tahrirlash uchun restoran admini bilan bog'laning")}>Ma'lumotlarni tahrirlash</button></section><div className="profile-side"><section className="panel availability"><div className="panel-head"><div><h2>Ish holati</h2><p>Buyurtmalarni qabul qilish</p></div><span className={`availability-dot ${online?"on":""}`}/></div><div className="availability-state"><b>{online?"Siz hozir onlinesiz":"Siz offlinesiz"}</b><span>{online?"Yangi buyurtmalar sizga kelishi mumkin.":"Yangi buyurtmalar kelmaydi."}</span></div><button className={`availability-btn ${online?"":"start"}`} onClick={()=>setOnline(!online)}><Power size={16}/>{online?"Ishni yakunlash":"Ishni boshlash"}</button></section><section className="panel settings-list"><h2>Sozlamalar</h2><button onClick={()=>notify("Bildirishnoma sozlamalari")}><Bell/>Bildirishnomalar<ChevronRight/></button><button onClick={()=>notify("Xavfsizlik sozlamalari")}><ShieldCheck/>Xavfsizlik<ChevronRight/></button><button onClick={()=>notify("Yordam markazi")}><CircleHelp/>Yordam markazi<ChevronRight/></button><button onClick={onLogout}><LogOut/>Tizimdan chiqish<ChevronRight/></button></section></div></div></div>;
}

export default App;
