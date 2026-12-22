import React, { useEffect, useMemo, useRef, useState } from "react";
import { Lock, User as UserIcon, AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import Toast from "./components/Toast";
import { CheckoutModal, OrderDetailsModal, CancelOrderModal } from "./components/Modal";
import POSPage from "./pages/POSPage";
import KDSPage from "./pages/KDSPage";
import OrdersPage from "./pages/OrdersPage";
import ReportsPage from "./pages/ReportsPage";
import TablesPage from "./pages/TablesPage";
import { api } from "./api";
import { getAuth, setAuth, clearAuth } from "./auth";

const TYPE_TO_BACKEND = { "Yetkazib berish": "delivery", "Olib ketish": "pickup", "Restoranda": "dine_in" };
const TYPE_FROM_BACKEND = { delivery: "Yetkazib berish", pickup: "Olib ketish", dine_in: "Restoranda" };
const PAYMENT_TO_BACKEND = { "Naqd pul": "cash", "Click": "click", "Payme": "payme" };
const PAYMENT_FROM_BACKEND = { cash: "Naqd pul", card: "Karta", mixed: "Aralash", click: "Click", payme: "Payme" };
const STATUS_DISPLAY = {
  placed: "new", preparing: "preparing", ready: "ready", picked_up: "ready",
  accepted: "ready", on_the_way: "ready", delivered: "handed", cancelled: "handed",
};
const PLACEHOLDER_IMG = "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=500&q=80";

function toViewOrder(o, now) {
  const created = new Date(o.createdAt);
  const elapsed = Math.max(0, Math.round((now - created) / 60000));
  return {
    id: o.id,
    name: o.customerName || "Mehmon",
    type: TYPE_FROM_BACKEND[o.orderType] || o.orderType,
    status: STATUS_DISPLAY[o.status] || "new",
    time: created.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
    elapsed,
    priority: false,
    phone: o.phone || "—",
    address: o.address || (o.orderType === "pickup" ? "Olib ketish" : o.orderType === "dine_in" ? "Stol ko'rsatilmagan" : "—"),
    payment: PAYMENT_FROM_BACKEND[o.paymentMethod] || o.paymentMethod,
    courier: o.courierName || "—",
    note: o.note || "",
    items: (o.items || []).map((it, index) => ({
      index, name: it.name, qty: it.quantity ?? it.qty ?? 1, price: it.price, ready: !!it.ready,
    })),
    total: o.total,
    isPaid: !!o.isPaid,
    rawStatus: o.status,
    rawType: o.orderType,
    rawPayment: o.paymentMethod,
    rawCreatedAt: o.createdAt,
    deliveredAt: o.deliveredAt,
    preparedByName: o.preparedByName,
    handedOverByName: o.handedOverByName,
  };
}

function nextRawStatus(viewOrder) {
  if (viewOrder.rawStatus === "placed") return "preparing";
  if (viewOrder.rawStatus === "ready" && viewOrder.rawType !== "delivery") return "delivered";
  return null;
}

// Oshxona (kitchen) bosqichlarini faqat oshxona xodimi/admin boshqaradi; kassir faqat kuzatadi.
// Topshirish (handover) esa buyurtma turiga qarab boshqa xodimga tegishli: stol — afitsant
// (o'z ilovasidan), olib ketish — kassir, yetkazib berish — kuryer ilovasi (bu yerda emas).
function canAdvanceOrder(viewOrder, role) {
  if (role === "restaurant_admin") return true;
  if (viewOrder.rawStatus === "placed") return role === "kitchen";
  if (viewOrder.rawStatus === "ready") {
    if (viewOrder.rawType === "pickup") return role === "cashier";
    return false;
  }
  return false;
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
            <div className="login-brand-mark">Q</div>
          </div>
          <h2>Kassa endi bir tugma masofasida.</h2>
          <p>Buyurtmani qabul qiling, to'lovni yakunlang va oshxonaga yuboring — hammasi bitta ekranda.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Tezkor hisob-kitob</li>
            <li><CheckCircle2 size={16} /> Buyurtmalarni kuzatish</li>
            <li><CheckCircle2 size={16} /> Smena hisobotlari</li>
          </ul>
        </aside>
        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Kassir kirishi</h1>
            <p className="register-sub">Restoran administratori bergan login va parol bilan kiring.</p>
            <FieldIcon icon={UserIcon} label="LOGIN">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="kassir_login" autoFocus required autoComplete="username" />
            </FieldIcon>
            <FieldIcon icon={Lock} label="PAROL">
              <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" />
              <button type="button" className="pw-toggle" tabIndex={-1} onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </FieldIcon>
            {error && <div className="login-error"><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{error}</div>}
            <button className="checkout-btn" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
              {busy ? <><Loader2 size={17} className="spin" /> Tekshirilmoqda...</> : "Kirish"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [auth, setAuthState] = useState(getAuth);
  const [page, setPage] = useState(() => (getAuth()?.user?.role === "kitchen" ? "kds" : "pos"));
  const [rawOrders, setRawOrders] = useState([]);
  const [connected, setConnected] = useState(false);
  const [rawProducts, setRawProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [category, setCategory] = useState("Barchasi");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("Yetkazib berish");
  const [customer, setCustomer] = useState({ name: "", phone: "", address: "" });
  const [tableId, setTableId] = useState(null);
  const [rawTables, setRawTables] = useState([]);
  const [tableOpenOrders, setTableOpenOrders] = useState([]);
  const [note, setNote] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [discount, setDiscount] = useState(0);
  const [payment, setPayment] = useState("Naqd pul");
  const [modal, setModal] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [toast, setToast] = useState("");
  const [time, setTime] = useState(new Date());
  const [held, setHeld] = useState([]);
  const [heldSeq, setHeldSeq] = useState(1);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("qozon_kassa_sidebar_collapsed") === "1");

  const toggleSidebar = () => setSidebarCollapsed((prev) => {
    localStorage.setItem("qozon_kassa_sidebar_collapsed", prev ? "0" : "1");
    return !prev;
  });

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Tezkor klaviatura tugmalari: "/" yoki ⌘/Ctrl+K — qidiruv, F2 — to‘lov, Esc — yopish
  useEffect(() => {
    const onKey = (event) => {
      const tag = event.target.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      if ((event.key === "k" || event.key === "K") && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        if (page === "pos") document.getElementById("pos-search")?.focus();
      } else if (event.key === "Escape") {
        if (modal) setModal(null);
      } else if (event.key === "/" && !typing && page === "pos") {
        event.preventDefault();
        document.getElementById("pos-search")?.focus();
      } else if (event.key === "F2" && page === "pos" && cart.length && !modal) {
        event.preventDefault();
        setModal("checkout");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, modal, cart.length]);

  // Backend'dan (Django) buyurtmalarni muntazam so'rab, oshxona ekranini jonli saqlaymiz.
  // Faqat so'nggi 60 kunni so'raymiz — aks holda restoran ishlagani sari butun tarix
  // har 3 soniyada qayta yuklanib, tarmoq va ekranni foydasiz sekinlashtirar edi.
  const firstTickRef = useRef(true);
  const ordersSinceRef = useRef(new Date(Date.now() - 60 * 86400000).toISOString());
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.listOrders(ordersSinceRef.current);
        if (cancelled) return;
        setRawOrders(fresh);
        setConnected(true);
        firstTickRef.current = false;
      } catch {
        setConnected(false);
        if (!getAuth()) setAuthState(null);
      }
    };
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [auth]);

  useEffect(() => {
    if (!auth) return;
    api.listProducts().then(setRawProducts).catch(() => {});
  }, [auth]);

  // Stollar holatini ham jonli kuzatamiz — afitsant stolga buyurtma ochsa, kassada darhol ko'rinadi.
  useEffect(() => {
    if (!auth) return undefined;
    let cancelled = false;
    const tick = async () => {
      try {
        const fresh = await api.listTables();
        if (!cancelled) setRawTables(fresh);
      } catch {
        /* keyingi urinishda qayta so'raladi */
      }
    };
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [auth]);

  // Restoranda turi + stol tanlangan paytda — shu stolning hali kassada yopilmagan
  // (avval yuborilgan) buyurtmalarini jonli kuzatamiz, shu bilan savdo paneli "stol hisobi"
  // sifatida ishlaydi: yangi mahsulotlar eskilarning ustiga qo‘shiladi, alohida sessiya ochilmaydi.
  useEffect(() => {
    if (!auth || type !== "Restoranda" || !tableId) { setTableOpenOrders([]); return undefined; }
    let cancelled = false;
    const tick = () => api.tableOrders(tableId).then((fresh) => !cancelled && setTableOpenOrders(fresh)).catch(() => {});
    tick();
    const interval = setInterval(tick, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [auth, type, tableId]);

  const products = useMemo(() => rawProducts.map((p) => ({
    id: p.id, name: p.name, desc: p.description || "", price: p.price,
    cat: p.category || "Boshqa", img: p.imageUrl || PLACEHOLDER_IMG,
  })), [rawProducts]);

  const categories = useMemo(
    () => ["Barchasi", ...Array.from(new Set(products.map((p) => p.cat)))],
    [products]
  );

  const orders = useMemo(() => rawOrders.map((o) => toViewOrder(o, time)), [rawOrders, time]);
  const activeOrder = orders.find((o) => o.id === selectedOrderId) || orders[0];

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.qty, 0), [cart]);
  const total = Math.max(0, subtotal - discount);

  const addToCart = (product) => setCart((current) => {
    const existing = current.find((item) => item.id === product.id);
    return existing
      ? current.map((item) => item.id === product.id ? { ...item, qty: item.qty + 1 } : item)
      : [...current, { ...product, qty: 1 }];
  });

  const changeQuantity = (productId, difference) => {
    setCart((current) => current
      .map((item) => item.id === productId ? { ...item, qty: item.qty + difference } : item)
      .filter((item) => item.qty > 0));
  };

  const advanceOrder = async (order) => {
    const next = nextRawStatus(order);
    if (!next) {
      setToast(order.rawStatus === "ready" ? "Bu buyurtma kuryer tomonidan olinishini kutmoqda" : "Bu bosqichda amal mavjud emas");
      return;
    }
    try {
      const updated = await api.setOrderStatus(order.id, next);
      setRawOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
      setToast("Buyurtma holati yangilandi");
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const toggleItemReady = async (order, index, ready) => {
    try {
      const updated = await api.setItemReady(order.id, index, ready);
      setRawOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const holdOrder = () => {
    if (!cart.length) return setToast("Savat bo‘sh — kutishga qo‘yib bo‘lmaydi");
    const ticket = {
      ref: `K-${heldSeq}`, cart, customer, note, type, discount,
      at: time.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
      units: cart.reduce((sum, item) => sum + item.qty, 0),
    };
    setHeld((current) => [...current, ticket]);
    setHeldSeq((value) => value + 1);
    setCart([]);
    setCustomer({ name: "", phone: "", address: "" });
    setNote("");
    setDiscount(0);
    return setToast(`${ticket.ref} buyurtma kutishga qo‘yildi`);
  };

  const resumeHeld = (ticket) => {
    if (cart.length) {
      const parked = {
        ref: `K-${heldSeq}`, cart, customer, note, type, discount,
        at: time.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }),
        units: cart.reduce((sum, item) => sum + item.qty, 0),
      };
      setHeld((current) => [...current.filter((item) => item.ref !== ticket.ref), parked]);
      setHeldSeq((value) => value + 1);
    } else {
      setHeld((current) => current.filter((item) => item.ref !== ticket.ref));
    }
    setCart(ticket.cart);
    setCustomer(ticket.customer);
    setNote(ticket.note);
    setType(ticket.type);
    setDiscount(ticket.discount);
    setToast(`${ticket.ref} buyurtma davom ettirildi`);
  };

  const removeHeld = (ref) => setHeld((current) => current.filter((item) => item.ref !== ref));

  const createOrder = async (change = 0) => {
    if (!cart.length) return setToast("Avval mahsulot tanlang");
    if (type !== "Restoranda" && (!customer.name.trim() || !customer.phone.trim() || (type === "Yetkazib berish" && !customer.address.trim()))) {
      return setToast("Mijoz ma’lumotlarini to‘ldiring");
    }
    try {
      const created = await api.createOrder({
        orderType: TYPE_TO_BACKEND[type] || "pickup",
        paymentMethod: PAYMENT_TO_BACKEND[payment] || "cash",
        customerName: type === "Restoranda" ? "" : customer.name.trim(),
        phone: type === "Restoranda" ? "" : customer.phone.trim(),
        address: type === "Yetkazib berish" ? customer.address.trim() : "",
        table: type === "Restoranda" ? tableId : null,
        note: type === "Olib ketish" && pickupTime
          ? `Olib ketish vaqti: ${pickupTime}${note.trim() ? ` — ${note.trim()}` : ""}`
          : note,
        items: cart.map((item) => ({ id: item.id, name: item.name, price: item.price, quantity: item.qty })),
        subtotal, deliveryFee: 0, discount, total,
      });
      setRawOrders((list) => [created, ...list]);
      setCart([]);
      setCustomer({ name: "", phone: "", address: "" });
      setNote("");
      setPickupTime("");
      setDiscount(0);
      setModal(null);
      if (type === "Restoranda") {
        setToast(`${created.id} stolga yuborildi`);
        api.listTables().then(setRawTables).catch(() => {});
        api.tableOrders(tableId).then(setTableOpenOrders).catch(() => {});
        setPage("tables");
      } else {
        setToast(`${created.id} qabul qilindi${change > 0 ? ` · Qaytim: ${new Intl.NumberFormat("uz-UZ").format(change)} so‘m` : ""}`);
        setPage("kds");
      }
      setTableId(null);
    } catch (err) {
      setToast(err.message || "Buyurtma yaratishda xatolik");
    }
  };

  const payTable = async (table, amounts) => {
    const result = await api.payTable(table.id, amounts);
    const fresh = await api.listTables();
    setRawTables(fresh);
    if (table.id === tableId) api.tableOrders(tableId).then(setTableOpenOrders).catch(() => {});
    setToast(result.settled
      ? `Stol ${table.number} — hisob to‘liq yopildi`
      : `Stol ${table.number} — qisman to‘lov qabul qilindi. Qoldiq: ${new Intl.NumberFormat("uz-UZ").format(result.remaining)} so‘m`);
  };

  const requestTablePayment = async (table, requested) => {
    try {
      await api.requestTablePayment(table.id, requested);
      const fresh = await api.listTables();
      setRawTables(fresh);
      setToast(requested ? `Stol ${table.number} — hisob so‘ralgan deb belgilandi` : `Stol ${table.number} — belgi olib tashlandi`);
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const printReceipt = () => {
    window.print();
    setToast("Chek chop etish oynasi ochildi");
  };

  const cancelSelectedOrder = async () => {
    if (!selectedOrderId) return;
    try {
      const updated = await api.setOrderStatus(selectedOrderId, "cancelled");
      setRawOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
      setModal(null);
      setCancelReason("");
      setSelectedOrderId(null);
      setToast("Buyurtma bekor qilindi");
    } catch (err) {
      setToast(err.message || "Xatolik yuz berdi");
    }
  };

  const openDetails = (order) => {
    setSelectedOrderId(order.id);
    setModal("details");
  };

  const logout = () => { clearAuth(); setAuthState(null); };

  const restaurantName = auth?.user?.restaurant?.name;
  const cashierName = auth?.user?.displayName;
  const role = auth?.user?.role;

  const renderPage = () => {
    const sharedOrders = { orders, onDetails: openDetails };
    switch (page) {
      case "kds":
        return <KDSPage orders={orders} role={role} onAdvance={advanceOrder} onToggleItem={toggleItemReady} onDetails={openDetails} time={time} />;
      case "orders":
        return <OrdersPage {...sharedOrders} query={query} onQueryChange={setQuery} />;
      case "tables":
        return <TablesPage tables={rawTables} onPay={payTable} onRequestPayment={requestTablePayment} onGoToPos={(table) => { setType("Restoranda"); setTableId(table.id); setPage("pos"); }} />;
      case "reports":
        return <ReportsPage orders={orders} time={time} cashierName={cashierName} />;
      default:
        return <POSPage
          products={products} categories={categories} cart={cart} category={category} onCategoryChange={setCategory}
          query={query} onQueryChange={setQuery} onAdd={addToCart} onQtyChange={changeQuantity}
          type={type} onTypeChange={setType} customer={customer} onCustomerChange={setCustomer}
          tables={rawTables} tableId={tableId} onTableChange={setTableId} tableOpenOrders={tableOpenOrders}
          onPayTable={payTable} onRequestPayment={requestTablePayment}
          note={note} onNoteChange={setNote} pickupTime={pickupTime} onPickupTimeChange={setPickupTime}
          discount={discount} onDiscountChange={setDiscount}
          subtotal={subtotal} total={total}
          onCheckout={type === "Restoranda" ? () => createOrder(0) : () => setModal("checkout")}
          onClear={() => { setCart([]); setToast("Savat tozalandi"); }} time={time}
          held={held} onHold={holdOrder} onResume={resumeHeld} onRemoveHeld={removeHeld}
        />;
    }
  };

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); if (res?.user?.role === "kitchen") setPage("kds"); }} />;

  return (
    <div className={`app-shell${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <Sidebar page={page} onNavigate={setPage} newOrders={orders.filter((order) => order.status === "new").length} occupiedTables={rawTables.filter((t) => t.status === "occupied").length} restaurantName={restaurantName} cashierName={cashierName} role={role} onLogout={logout} collapsed={sidebarCollapsed} onToggleCollapsed={toggleSidebar} />
      <main className="main-area">
        <Topbar page={page} time={time} onNotify={() => setToast("Hozircha yangi bildirishnoma yo‘q")} restaurantName={restaurantName} cashierName={cashierName} connected={connected} />
        {renderPage()}
      </main>

      {modal === "checkout" && <CheckoutModal total={total} customer={customer} payment={payment} onPaymentChange={setPayment} onClose={() => setModal(null)} onConfirm={createOrder} />}
      {modal === "details" && <OrderDetailsModal order={activeOrder} role={role} onClose={() => setModal(null)} onAdvance={() => { advanceOrder(activeOrder); setModal(null); }} onPrint={printReceipt} onCancel={() => setModal("cancel")} />}
      {modal === "cancel" && <CancelOrderModal reason={cancelReason} onReasonChange={setCancelReason} onClose={() => setModal("details")} onConfirm={cancelSelectedOrder} />}
      <Toast message={toast} />

      <div className="print-receipt">
        <h2>{restaurantName || "QOZON"}</h2><p>Oshxona va milliy taomlar</p><hr />
        <b>{activeOrder?.id || "Yangi buyurtma"}</b>
        <p>{new Date().toLocaleString("uz-UZ")}</p>
        {(activeOrder?.items || cart).map((item, index) => <p key={index}>{item.qty} × {item.name}<span>{new Intl.NumberFormat("uz-UZ").format(item.qty * item.price)} so‘m</span></p>)}
        <hr /><h3>{new Intl.NumberFormat("uz-UZ").format(activeOrder?.total ?? total)} so‘m</h3><p>Xaridingiz uchun rahmat!</p>
      </div>
    </div>
  );
}
