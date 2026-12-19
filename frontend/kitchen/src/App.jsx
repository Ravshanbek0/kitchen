import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Lock, User as UserIcon, AlertCircle, CheckCircle2, Eye, EyeOff, Loader2,
  Volume2, VolumeX, Maximize, Minimize, LogOut, ClipboardList, History as HistoryIcon,
} from "lucide-react";
import { api } from "./api";
import { getAuth, setAuth, clearAuth } from "./auth";
import { unlockSound, playNewOrderChime } from "./sound";
import Board from "./components/Board";
import HistoryView from "./components/HistoryView";

const TYPE_FROM_BACKEND = { delivery: "Yetkazib berish", pickup: "Olib ketish", dine_in: "Restoranda" };
const STATUS_DISPLAY = {
  placed: "new", preparing: "preparing", ready: "ready", picked_up: "handed",
  accepted: "ready", on_the_way: "ready", delivered: "handed", cancelled: "handed",
};
const MUTE_KEY = "qozon_kitchen_muted";

function toViewOrder(o, now) {
  const created = new Date(o.createdAt);
  const elapsed = Math.max(0, Math.round((now - created) / 60000));
  return {
    id: o.id,
    type: TYPE_FROM_BACKEND[o.orderType] || o.orderType,
    status: STATUS_DISPLAY[o.status] || "new",
    rawStatus: o.status,
    rawType: o.orderType,
    rawCreatedAt: o.createdAt,
    tableNumber: o.tableNumber || null,
    source: o.source,
    sourceLabel: o.sourceLabel,
    time: created.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
    elapsed,
    note: o.note || "",
    items: (o.items || []).map((it, index) => ({
      index, name: it.name, qty: it.quantity ?? it.qty ?? 1, ready: !!it.ready,
    })),
  };
}

function FieldIcon({ icon: Icon, label, children }) {
  return (
    <div className="field-group">
      <label>{label}</label>
      <div className="icon-input"><Icon size={18} />{children}</div>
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
    <div className="k-login-screen">
      <form className="k-login-card" onSubmit={submit} noValidate>
        <div className="k-login-brand"><span className="k-login-mark">Q</span>OSHXONA EKRANI</div>
        <h1>Xodim kirishi</h1>
        <p className="k-login-sub">Restoran administratori bergan login va parol bilan kiring.</p>
        <FieldIcon icon={UserIcon} label="LOGIN">
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="oshxona_login" autoFocus required autoComplete="username" />
        </FieldIcon>
        <FieldIcon icon={Lock} label="PAROL">
          <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" />
          <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </FieldIcon>
        {error && <div className="k-login-error"><AlertCircle size={15} />{error}</div>}
        <button className="k-login-btn" disabled={busy}>
          {busy ? <><Loader2 size={20} className="spin" /> Tekshirilmoqda...</> : <>Kirish <CheckCircle2 size={20} /></>}
        </button>
      </form>
    </div>
  );
}

export default function App() {
  const [auth, setAuthState] = useState(getAuth);
  const [rawOrders, setRawOrders] = useState([]);
  const [connected, setConnected] = useState(false);
  const [time, setTime] = useState(new Date());
  const [tab, setTab] = useState("board");
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === "1");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Backend'dan buyurtmalarni muntazam so'rab, taxtani jonli saqlaymiz; yangi kelgan
  // buyurtmalarni (ilk yuklanishdan keyin) ovozli signal bilan bildiramiz.
  const firstTickRef = useRef(true);
  const seenNewIdsRef = useRef(new Set());
  // Faqat so'nggi 14 kunni so'raymiz — oshxona ekraniga eski tarix kerak emas, "Tarix"
  // bo'limi ham oxirgi 60 ta yozuvni ko'rsatadi; shu bilan har 3 soniyalik so'rov yengil qoladi.
  const ordersSinceRef = useRef(new Date(Date.now() - 14 * 86400000).toISOString());
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.listOrders(ordersSinceRef.current);
        if (cancelled) return;
        const isFirstTick = firstTickRef.current;
        const nextNewIds = new Set();
        let newlyArrived = 0;
        fresh.forEach((o) => {
          if (o.status !== "placed") return;
          nextNewIds.add(o.id);
          if (!isFirstTick && !seenNewIdsRef.current.has(o.id)) newlyArrived += 1;
        });
        seenNewIdsRef.current = nextNewIds;
        firstTickRef.current = false;
        if (newlyArrived > 0 && !muted) playNewOrderChime();
        if (newlyArrived > 0) setToast(newlyArrived === 1 ? "Yangi buyurtma keldi" : `${newlyArrived} ta yangi buyurtma keldi`);
        setRawOrders(fresh);
        setConnected(true);
      } catch {
        setConnected(false);
        if (!getAuth()) setAuthState(null);
      }
    };
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, muted]);

  const orders = useMemo(() => rawOrders.map((o) => toViewOrder(o, time)), [rawOrders, time]);

  const accept = async (order) => {
    try {
      const updated = await api.setOrderStatus(order.id, "preparing");
      setRawOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const handover = async (order) => {
    try {
      const updated = await api.setOrderStatus(order.id, "delivered");
      setRawOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
      setToast(`${order.id} — topshirildi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const toggleItem = async (order, index, ready) => {
    try {
      const updated = await api.setItemReady(order.id, index, ready);
      setRawOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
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

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => setToast("To'liq ekran rejimi qo'llab-quvvatlanmaydi"));
  };

  const logout = () => { clearAuth(); setAuthState(null); };

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); }} />;

  const role = auth?.user?.role;
  const restaurantName = auth?.user?.restaurant?.name || "QOZON";
  const newCount = orders.filter((o) => o.status === "new").length;
  const preparingCount = orders.filter((o) => o.status === "preparing").length;
  const readyCount = orders.filter((o) => o.status === "ready").length;

  return (
    <div className="k-shell">
      <header className="k-topbar">
        <div className="k-brand"><span className="k-brand-mark">Q</span><div><b>{restaurantName}</b><small>OSHXONA EKRANI</small></div></div>

        <div className="k-tabs">
          <button className={tab === "board" ? "on" : ""} onClick={() => setTab("board")}><ClipboardList size={20} /> Taxta</button>
          <button className={tab === "history" ? "on" : ""} onClick={() => setTab("history")}><HistoryIcon size={20} /> Tarix</button>
        </div>

        <div className="k-summary">
          <div className="k-summary-chip new"><b>{newCount}</b><small>Yangi</small></div>
          <div className="k-summary-chip preparing"><b>{preparingCount}</b><small>Tayyorlanmoqda</small></div>
          <div className="k-summary-chip ready"><b>{readyCount}</b><small>Tayyor</small></div>
        </div>

        <div className="k-top-actions">
          <span className={`k-connection ${connected ? "on" : "off"}`} title={connected ? "Ulangan" : "Ulanish yo'q"} />
          <span className="k-clock">{time.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}</span>
          <button className="k-icon-btn" onClick={toggleMute} title={muted ? "Ovozni yoqish" : "Ovozni o'chirish"}>
            {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
          </button>
          <button className="k-icon-btn" onClick={toggleFullscreen} title={isFullscreen ? "To'liq ekrandan chiqish" : "To'liq ekran"}>
            {isFullscreen ? <Minimize size={22} /> : <Maximize size={22} />}
          </button>
          <button className="k-icon-btn logout" onClick={logout} title="Chiqish"><LogOut size={22} /></button>
        </div>
      </header>

      <main className="k-main">
        {tab === "board"
          ? <Board orders={orders} role={role} onAccept={accept} onToggleItem={toggleItem} onHandover={handover} />
          : <HistoryView orders={orders} />}
      </main>

      {toast && <div className="k-toast">{toast}</div>}
    </div>
  );
}
