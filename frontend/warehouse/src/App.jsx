import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Warehouse, Lock, User as UserIcon, AlertCircle, LogOut, Search, Plus, X,
  AlertTriangle, PackagePlus, PackageMinus, CheckCircle2, Phone, Barcode, ScanLine, AtSign,
  Eye, EyeOff, Loader2, ShieldCheck, Trash2, Camera, CameraOff,
} from "lucide-react";
import Quagga from "@ericblade/quagga2";
import { api } from "./api";
import { getAuth, setAuth, clearAuth, initials } from "./auth";

const UNIT_LABEL = { kg: "kg", l: "litr", dona: "dona", g: "gramm" };

function fmt(n) {
  return new Intl.NumberFormat("uz-UZ", { maximumFractionDigits: 2 }).format(Number(n) || 0);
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
          <h2>Ombor endi bir joyda, qo'lingizda.</h2>
          <p>Xomashyoni qidirib yoki shtrix kodidan skanerlab qo'shing, zaxirani kuzating — qolganini oshxona o'zi sarflaydi.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Shtrix kod skaneri</li>
            <li><CheckCircle2 size={16} /> Kam zaxira ogohlantiruvi</li>
            <li><CheckCircle2 size={16} /> Tezkor qidiruv</li>
          </ul>
        </aside>
        <div className="register-form-panel">
          <form onSubmit={submit} noValidate>
            <h1>Omborchi kirishi</h1>
            <p className="register-sub">Restoran administratori bergan login va parol bilan kiring.</p>
            <FieldIcon icon={UserIcon} label="LOGIN">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="omborchi_login" autoFocus required autoComplete="username" />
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
// Ariza yuborilgach, admin "Omborchilar" sahifasida tasdiqlamaguncha kirib bo'lmaydi.
// Premium SaaS uslubidagi onboarding: katta ekranlarda chapda brend tanishtiruvi,
// o'ngda forma; 768px dan pastda bitta ustunga yig'iladi (styles.css'dagi media querylar).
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
          <h2>Ombor jamoasiga xush kelibsiz</h2>
          <p>{invite.restaurantName} restoranining xomashyo zaxirasini nazorat qiladigan jamoaga qo'shilyapsiz. Ma'lumotlaringizni kiriting — administrator tasdiqlashini kuting.</p>
          <ul className="register-benefits">
            <li><CheckCircle2 size={16} /> Mahsulotlar nazorati</li>
            <li><CheckCircle2 size={16} /> Ombor hisobini yuritish</li>
            <li><CheckCircle2 size={16} /> Tezkor boshqaruv</li>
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
                placeholder="Masalan: Sardor Rashidov" autoFocus required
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
                placeholder="omborchi_login" required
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

function TopBar({ restaurantName, keeperName, onLogout }) {
  return (
    <header className="topbar">
      <div className="brand-mini"><div className="brand-mark">{(restaurantName || "Q").charAt(0)}</div></div>
      <div className="topbar-title"><b>Ombor</b><small>{restaurantName}</small></div>
      <button className="avatar-btn" onClick={onLogout} title="Tizimdan chiqish">
        <span className="avatar">{initials(keeperName)}</span>
        <LogOut size={17} />
      </button>
    </header>
  );
}

const emptyIngredient = { name: "", unit: "kg", barcode: "", stockQty: 0, lowStockThreshold: 0, costPerUnit: 0 };

// Qidiruv maydoni ikki xil ishlaydi: (1) nomini yoza boshlasa — katalogdan qidirib
// ro'yxat chiqadi; (2) qo'l skaneri bilan shtrix kodni skanerlasa (raqamlar + Enter,
// xuddi klaviaturadan terilgandek kelishi) — onKeyDown shtrix kod bo'yicha avtomatik topadi.
function AddIngredientModal({ onClose, onSave, prefill }) {
  const [form, setForm] = useState({ ...emptyIngredient, ...prefill });
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const valid = form.name.trim().length > 0;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setSuggestions([]); setSearched(false); setSearching(false); return; }
    setSearching(true);
    const timer = setTimeout(() => {
      api.searchIngredientCatalog(q)
        .then((res) => setSuggestions(res))
        .catch(() => setSuggestions([]))
        .finally(() => { setSearching(false); setSearched(true); });
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const pickSuggestion = (item) => {
    setForm((f) => ({ ...f, name: item.name, unit: item.unit, barcode: item.barcode || f.barcode }));
    setQuery("");
    setSuggestions([]);
    setSearched(false);
  };

  const handleScanKeyDown = async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = query.trim();
    if (!code || !/^\d{6,}$/.test(code)) return;
    try {
      const found = await api.lookupIngredientBarcode(code);
      if (found.length) {
        pickSuggestion(found[0]);
      } else {
        setForm((f) => ({ ...f, barcode: code }));
        setQuery("");
        setSuggestions([]);
      }
    } catch {
      /* internet yo'q yoki server xato — qo'lda kiritishga qoladi */
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave({
        ...form,
        stockQty: Number(form.stockQty) || 0,
        lowStockThreshold: Number(form.lowStockThreshold) || 0,
        costPerUnit: Number(form.costPerUnit) || 0,
      });
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="modal-eyebrow">OMBOR</div><h2>Yangi xomashyo qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field">
            <label>QIDIRISH yoki SHTRIX KOD SKANERLASH</label>
            <input
              className="field-input"
              placeholder="Nomini yozing yoki qo'l skaneri bilan o'qiting..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleScanKeyDown}
              autoFocus
            />
            {suggestions.length > 0 && (
              <div className="catalog-dropdown">
                {suggestions.map((item) => (
                  <button type="button" key={item.id} className="catalog-option" onClick={() => pickSuggestion(item)}>
                    <b>{item.name}</b><small>{item.categoryLabel} · {UNIT_LABEL[item.unit]}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="scan-hint"><Barcode size={14} /> Qo'l skaneri ulangan bo'lsa, shu maydonga kursor turgan holda skanerlang</div>
          {searching && <div className="scan-hint">Qidirilmoqda...</div>}
          {!searching && searched && query.trim().length >= 2 && suggestions.length === 0 && (
            <div className="scan-hint">
              "{query.trim()}" uchun tayyor namuna topilmadi — bu faqat eng ko'p ishlatiladigan nomlar ro'yxati, to'liq baza emas. Pastdagi maydonlarga nomi, birligi va narxini qo'lda kiriting.
            </div>
          )}
          {prefill?.barcode && !form.name && (
            <div className="form-error" style={{ background: "#fff4e0", color: "#8a5a10" }}>
              Bu shtrix kod ({prefill.barcode}) bo'yicha mahsulot topilmadi — ma'lumotlarni qo'lda kiriting.
            </div>
          )}
          <div className="set-field"><label>NOMI</label><input className="field-input" placeholder="Masalan: Guruch" value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="set-field"><label>BIRLIK</label><select className="field-select" value={form.unit} onChange={(e) => set("unit", e.target.value)}>{Object.entries(UNIT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div className="set-field"><label>SHTRIX KOD (ixtiyoriy)</label><input className="field-input" placeholder="Qadoqlangan mahsulot bo'lsa" value={form.barcode} onChange={(e) => set("barcode", e.target.value)} /></div>
          <div className="set-field"><label>NARXI (so'm / birlik)</label><input className="field-input" type="number" min="0" value={form.costPerUnit} onChange={(e) => set("costPerUnit", e.target.value)} /></div>
          <div className="set-field"><label>BOSHLANG'ICH ZAXIRA</label><input className="field-input" type="number" min="0" step="0.01" value={form.stockQty} onChange={(e) => set("stockQty", e.target.value)} /></div>
          <div className="set-field"><label>PAST ZAXIRA CHEGARASI</label><input className="field-input" type="number" min="0" step="0.01" value={form.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Qo'shish"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MovementModal({ ingredient, direction, onClose, onSave }) {
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = Number(qty) > 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      const signed = direction === "in" ? Number(qty) : -Number(qty);
      await onSave({ ingredientId: ingredient.id, changeQty: signed, reason: direction === "in" ? "restock" : "adjustment", note });
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="modal-eyebrow">{ingredient.name}</div><h2>{direction === "in" ? "Kirim qo'shish" : "Kamaytirish"}</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label>MIQDORI ({UNIT_LABEL[ingredient.unit]})</label><input className="field-input" type="number" min="0" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus /></div>
          <div className="set-field"><label>IZOH (ixtiyoriy)</label><input className="field-input" placeholder="Masalan: yetkazib beruvchidan kelgan partiya" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Saqlash"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Bosh ekrandagi "Kirim qilish" tugmasi (yoki bitta mahsulot tepasidagi "Kirim" tugmasi)
// bilan ochiladigan yagona kirim qabul qilish ish maydoni. Ikki xil kiritish usuli bitta
// formaga olib keladi: (1) qo'l skaneri — shtrix kod maydoniga kursor turadi, Enter
// bosilgach avtomatik qidiradi; (2) nomi yoki shtrix kodi bo'yicha qo'lda qidirish.
// Mahsulot tanlanganda nomi/narxi/birligi avtomatik to'ladi, miqdor va narx tahrirlanadi,
// jami = narx * miqdor hisoblanadi. "Kirimga qo'shish" bosilganda qator kirim ro'yxatiga
// tushadi (xuddi shu mahsulot ro'yxatda bo'lsa — miqdori oshiriladi, dublikat qator
// yaratilmaydi), har bir qatorning narxi/miqdori ro'yxatda ham tahrirlanadi va o'chiriladi.
// Yakunlashda har bir qator uchun mavjud /receive/ endpointi ketma-ket chaqiriladi.
function ReceivingWorkspace({ ingredients, initialIngredient, onClose, onIngredientUpdated, onCreateIngredient, notify }) {
  const [lines, setLines] = useState([]);
  const [barcodeValue, setBarcodeValue] = useState("");
  const [busyBarcode, setBusyBarcode] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(null);
  const [activeQty, setActiveQty] = useState("1");
  const [activePrice, setActivePrice] = useState("");
  const [notFoundPrefill, setNotFoundPrefill] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const barcodeRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const cameraViewRef = useRef(null);
  const lastScanRef = useRef({ code: "", at: 0 });

  const focusBarcode = () => requestAnimationFrame(() => barcodeRef.current?.focus());

  // Kamera orqali skanerlash: USB/Bluetooth skaner bo'lmasa ham, telefon/noutbuk
  // kamerasidan shtrix kodni o'qiydi. Chiziqli (EAN/UPC) shtrix kodlarni
  // zxing'ga qaraganda ancha ishonchliroq o'qiydigan Quagga2 kutubxonasi
  // ishlatiladi. Topilgan kod xuddi qo'lda kiritilgandek resolveBarcode() ga
  // uzatiladi — qolgan mantiq (mavjud/yangi/kirim ro'yxatda bor) o'zgarishsiz
  // ishlaydi. Shovqinli/noaniq o'qishlar (decodedCodes xatolik o'rtachasi
  // yuqori) e'tiborsiz qoldiriladi, bir xil kod 1.8s ichida qayta ishlov
  // ko'rmaydi.
  useEffect(() => {
    if (!cameraOpen) return undefined;
    const target = cameraViewRef.current;
    if (!target) return undefined;
    let cancelled = false;
    let initialized = false;

    const onDetected = (result) => {
      const codes = result?.codeResult?.decodedCodes || [];
      const errors = codes.filter((c) => typeof c.error === "number").map((c) => c.error);
      const avgError = errors.length ? errors.reduce((a, b) => a + b, 0) / errors.length : 1;
      if (avgError > 0.12) return;
      const code = result?.codeResult?.code;
      if (!code) return;
      const now = Date.now();
      if (code === lastScanRef.current.code && now - lastScanRef.current.at < 1800) return;
      lastScanRef.current = { code, at: now };
      resolveBarcode(code);
    };

    Quagga.init(
      {
        inputStream: {
          type: "LiveStream",
          target,
          constraints: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
          area: { top: "25%", bottom: "25%", left: "8%", right: "8%" },
        },
        locator: { patchSize: "medium", halfSample: true },
        numOfWorkers: 0,
        decoder: {
          readers: ["ean_reader", "ean_8_reader", "upc_reader", "upc_e_reader", "code_128_reader", "code_39_reader"],
        },
        locate: true,
      }
    )
      .then(() => {
        if (cancelled) return;
        initialized = true;
        Quagga.onDetected(onDetected);
        Quagga.start();
      })
      .catch((err) => {
        if (cancelled) return;
        const name = err?.name || "";
        let message = "Kamerani ishga tushirib bo'lmadi.";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          message = "Kameraga ruxsat berilmadi. Brauzer manzil satridagi qulfcha belgisidan ruxsat bering.";
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          message = "Kamera topilmadi. Qurilmada veb-kamera borligini tekshiring.";
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          message = "Kameradan foydalanib bo'lmadi — ehtimol boshqa dastur (Zoom, Teams va h.k.) band qilgan.";
        } else if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
          message = "Kamera so'ralgan sifatni qo'llab-quvvatlamaydi.";
        } else if (typeof err === "string") {
          message = `Kamerani ishga tushirishda xatolik: ${err}`;
        }
        setCameraError(message);
        setCameraOpen(false);
      });

    return () => {
      cancelled = true;
      if (initialized) {
        Quagga.offDetected(onDetected);
        Quagga.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOpen]);

  useEffect(() => {
    if (initialIngredient) selectIngredient(initialIngredient);
    focusBarcode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectIngredient = (ing) => {
    setActive(ing);
    setActiveQty("1");
    setActivePrice(ing.costPerUnit ? String(ing.costPerUnit) : "");
    setQuery("");
    setError("");
  };

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ingredients.filter((i) => i.name.toLowerCase().includes(q) || i.barcode?.includes(q)).slice(0, 8);
  }, [ingredients, query]);

  // Mahsulotni kirim ro'yxatiga qo'shadi: agar shu mahsulot allaqachon ro'yxatda bo'lsa,
  // yangi qator ochmaydi — mavjud qatorning miqdorini oshiradi.
  const addToCart = (ing, qty, price) => {
    const idx = lines.findIndex((l) => l.ingredientId === ing.id);
    if (idx !== -1) {
      const newQty = Number(lines[idx].qty) + qty;
      setLines((list) => list.map((l, i) => (i === idx ? { ...l, qty: newQty, price } : l)));
      notify(`${ing.name} ro'yxatda bor edi — miqdori ${fmt(newQty)} ${UNIT_LABEL[ing.unit]} ga oshirildi`);
    } else {
      setLines((list) => [...list, { ingredientId: ing.id, name: ing.name, unit: ing.unit, barcode: ing.barcode, qty, price }]);
      notify(`${ing.name} kirim ro'yxatiga qo'shildi`);
    }
    setActive(null); setActiveQty("1"); setActivePrice(""); setQuery("");
    focusBarcode();
  };

  const handleAddToCart = () => {
    if (!active) return;
    const qty = Number(activeQty);
    if (!(qty > 0)) { setError("To'g'ri miqdor kiriting"); return; }
    addToCart(active, qty, activePrice.trim() === "" ? 0 : Number(activePrice));
  };

  const resolveBarcode = async (explicitCode) => {
    const code = (explicitCode ?? barcodeValue).trim();
    if (!code) return;
    setBarcodeValue("");
    setBusyBarcode(true); setError("");
    try {
      const existing = ingredients.find((i) => i.barcode && i.barcode === code);
      if (existing) {
        const inCart = lines.find((l) => l.ingredientId === existing.id);
        if (inCart) {
          // Shtrix kod qayta skanerlandi — dublikat qator o'rniga mavjud qatorning
          // miqdorini 1 taga oshiramiz (narxi o'zgarmaydi).
          addToCart(existing, 1, inCart.price);
        } else {
          selectIngredient(existing);
        }
      } else {
        const catalogMatches = await api.lookupIngredientBarcode(code);
        setNotFoundPrefill({ barcode: code, name: catalogMatches[0]?.name || "", unit: catalogMatches[0]?.unit || "kg" });
      }
    } catch (err) {
      setError(err.message || "Qidirishda xatolik yuz berdi");
    } finally {
      setBusyBarcode(false);
      focusBarcode();
    }
  };

  const handleCreateIngredient = async (data) => {
    const created = await onCreateIngredient(data);
    setNotFoundPrefill(null);
    if (created) selectIngredient(created);
  };

  const updateLine = (id, patch) => setLines((list) => list.map((l) => (l.ingredientId === id ? { ...l, ...patch } : l)));
  const removeLine = (id) => setLines((list) => list.filter((l) => l.ingredientId !== id));

  const overallTotal = useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.price) || 0), 0),
    [lines]
  );
  const activeTotal = (Number(activeQty) || 0) * (Number(activePrice) || 0);

  const handleSubmit = async () => {
    if (!lines.length || submitting) return;
    setSubmitting(true); setSubmitError("");
    const batchCount = lines.length;
    const batchTotal = overallTotal;
    const remaining = [...lines];
    try {
      while (remaining.length) {
        const line = remaining[0];
        const payload = { quantity: Number(line.qty), note: "Kirim qilish ekrani orqali qabul qilindi" };
        if (Number(line.price) > 0) payload.costPerUnit = Number(line.price);
        const updated = await api.receiveStock(line.ingredientId, payload);
        onIngredientUpdated(updated);
        remaining.shift();
        setLines((list) => list.filter((l) => l.ingredientId !== line.ingredientId));
      }
      notify(`${batchCount} ta mahsulot omborga kirim qilindi — jami ${fmt(batchTotal)} so'm`);
      onClose();
    } catch (err) {
      setSubmitError(err.message || "Xatolik yuz berdi. Qolgan qatorlar ro'yxatda saqlanib qoldi — qayta urinib ko'ring.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal receiving-modal">
        <div className="modal-head">
          <div><div className="modal-eyebrow">OMBOR</div><h2>Kirim qilish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="receiving-grid">
          <div className="receiving-panel">
            <div className="set-field">
              <label>SHTRIX KOD SKANERLASH</label>
              <div className="barcode-input-row">
                <input
                  ref={barcodeRef}
                  className="field-input"
                  placeholder="Qo'l skaneri bilan o'qiting..."
                  value={barcodeValue}
                  onChange={(e) => setBarcodeValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); resolveBarcode(); } }}
                  disabled={busyBarcode}
                />
                <button
                  type="button"
                  className={`camera-toggle-btn${cameraOpen ? " active" : ""}`}
                  onClick={() => { setCameraError(""); setCameraOpen((v) => !v); }}
                  title={cameraOpen ? "Kamerani yopish" : "Kamera bilan skanerlash"}
                >
                  {cameraOpen ? <CameraOff size={18} /> : <Camera size={18} />}
                </button>
              </div>
            </div>
            <div className="scan-hint"><Barcode size={14} /> Qo'l skaneri bo'lsa shu maydonga kursor turgan holda skanerlang, yoki kamera tugmasini bosing</div>
            {cameraOpen && (
              <div className="camera-scan-wrap">
                <div ref={cameraViewRef} className="camera-scan-view" />
                <div className="camera-scan-frame"><span className="corner-bl" /><span className="corner-br" /></div>
                <div className="camera-scan-hint">Shtrix kodni ramka ichiga tuting, yorug'da va harakatsiz ushlang</div>
              </div>
            )}
            {cameraError && <div className="form-error">{cameraError}</div>}

            <div className="set-field" style={{ position: "relative" }}>
              <label>YOKI NOMI / SHTRIX KOD BO'YICHA QIDIRING</label>
              <input
                className="field-input"
                placeholder="Mahsulot nomini yozing..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {searchResults.length > 0 && (
                <div className="catalog-dropdown">
                  {searchResults.map((ing) => (
                    <button type="button" key={ing.id} className="catalog-option" onClick={() => selectIngredient(ing)}>
                      <b>{ing.name}</b>
                      <small>{fmt(ing.stockQty)} {UNIT_LABEL[ing.unit]} mavjud · {ing.costPerUnit ? `${fmt(ing.costPerUnit)} so'm` : "narx belgilanmagan"}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && <div className="form-error">{error}</div>}

            {active ? (
              <div className="active-product-card">
                <div className="active-product-head">
                  <div>
                    <div className="active-product-name">{active.name}</div>
                    {active.barcode && <div className="ing-barcode"><Barcode size={12} /> {active.barcode}</div>}
                  </div>
                  <button type="button" className="modal-close" onClick={() => setActive(null)}><X size={14} /></button>
                </div>
                <div className="active-product-fields">
                  <div className="set-field">
                    <label>MIQDORI ({UNIT_LABEL[active.unit]})</label>
                    <input className="field-input" type="number" min="0.01" step="0.01" value={activeQty} onChange={(e) => setActiveQty(e.target.value)} autoFocus />
                  </div>
                  <div className="set-field">
                    <label>NARXI (so'm / {UNIT_LABEL[active.unit]})</label>
                    <input className="field-input" type="number" min="0" placeholder="0" value={activePrice} onChange={(e) => setActivePrice(e.target.value)} />
                  </div>
                </div>
                <div className="active-product-total"><span>Jami</span><b>{fmt(activeTotal)} so'm</b></div>
                <button type="button" className="btn btn-primary" style={{ width: "100%" }} disabled={!(Number(activeQty) > 0)} onClick={handleAddToCart}>
                  <Plus size={16} /> Kirimga qo'shish
                </button>
              </div>
            ) : (
              <div className="active-product-placeholder">
                <ScanLine size={22} />
                <span>Mahsulotni skanerlang yoki qidirib tanlang</span>
              </div>
            )}
          </div>

          <div className="receiving-cart">
            <div className="receiving-cart-head">
              <h3>Kirim ro'yxati</h3>
              {lines.length > 0 && <span className="count-chip">{lines.length}</span>}
            </div>
            {!lines.length ? (
              <div className="cart-empty">Hali mahsulot qo'shilmadi</div>
            ) : (
              <div className="cart-list">
                {lines.map((line) => (
                  <div className="cart-row" key={line.ingredientId}>
                    <div className="cart-row-name">{line.name}<small>{UNIT_LABEL[line.unit]}</small></div>
                    <input
                      className="cart-input" type="number" min="0.01" step="0.01"
                      value={line.qty}
                      onChange={(e) => updateLine(line.ingredientId, { qty: e.target.value })}
                    />
                    <input
                      className="cart-input" type="number" min="0"
                      value={line.price}
                      onChange={(e) => updateLine(line.ingredientId, { price: e.target.value })}
                    />
                    <div className="cart-row-total">{fmt((Number(line.qty) || 0) * (Number(line.price) || 0))}</div>
                    <button type="button" className="cart-row-remove" onClick={() => removeLine(line.ingredientId)} title="O'chirish">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="cart-footer">
              <div className="cart-total-row"><span>Umumiy summa</span><b>{fmt(overallTotal)} so'm</b></div>
              {submitError && <div className="form-error">{submitError}</div>}
              <button type="button" className="btn btn-primary" style={{ width: "100%" }} disabled={!lines.length || submitting} onClick={handleSubmit}>
                {submitting ? <><Loader2 size={16} className="spin" /> Yuborilmoqda...</> : `Kirimni yakunlash (${lines.length})`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {notFoundPrefill && (
        <AddIngredientModal prefill={notFoundPrefill} onClose={() => setNotFoundPrefill(null)} onSave={handleCreateIngredient} />
      )}
    </div>
  );
}

export default function App() {
  const registerToken = window.location.pathname.match(/^\/register\/([^/]+)/)?.[1];
  if (registerToken) return <RegisterScreen token={registerToken} />;

  const [auth, setAuthState] = useState(getAuth);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");

  const notify = (message) => setToast(message);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!auth) return;
    setLoading(true);
    api.listIngredients().then(setIngredients).catch(() => {}).finally(() => setLoading(false));
  }, [auth]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter((i) => i.name.toLowerCase().includes(q) || i.barcode?.includes(q));
  }, [ingredients, query]);

  const logout = () => { clearAuth(); setAuthState(null); };

  if (!auth) return <LoginScreen onLogin={(res) => { setAuth(res); setAuthState(res); }} />;

  const addIngredient = async (data) => {
    const created = await api.createIngredient(data);
    setIngredients((list) => [created, ...list]);
    notify(`${created.name} qo'shildi`);
    return created;
  };

  const saveMovement = async (payload) => {
    await api.createStockMovement(payload);
    const fresh = await api.listIngredients();
    setIngredients(fresh);
    notify("Zaxira yangilandi");
  };

  const applyIngredientUpdate = (updated) => {
    setIngredients((list) => list.map((i) => (i.id === updated.id ? updated : i)));
  };

  const restaurantName = auth?.user?.restaurant?.name;
  const keeperName = auth?.user?.displayName;

  return (
    <div className="app-shell">
      <TopBar restaurantName={restaurantName} keeperName={keeperName} onLogout={logout} />
      <main className="main-area">
        <div className="screen">
          <div className="screen-head">
            <div>
              <h1>Ombor <span className="dot">.</span></h1>
              <p>Ro'yxatda yo'q yangi tur uchun — <b>Xomashyo qo'shish</b>; mavjud xomashyoga yetkazib berilgan partiyani kiritish uchun — <b>Kirim qilish</b>.</p>
            </div>
            <div className="screen-head-actions">
              <button className="btn btn-ghost" onClick={() => setModal({ type: "add" })} title="Ombor ro'yxatida hali bo'lmagan yangi xomashyo turini qo'shish">
                <Plus size={16} /> Xomashyo qo'shish
              </button>
              <button className="btn btn-primary" onClick={() => setModal({ type: "receiving" })} title="Mavjud xomashyoga yangi partiya (yetkazib berish) qo'shish — zaxirani oshiradi">
                <PackagePlus size={16} /> Kirim qilish
              </button>
            </div>
          </div>
          <div className="searchbox">
            <Search size={18} color="#9aa093" />
            <input placeholder="Nomi yoki shtrix kod bo'yicha qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          {loading ? <div className="empty-state">Yuklanmoqda...</div> : !filtered.length ? (
            <div className="empty-state">
              <Warehouse size={28} />
              <b>{ingredients.length ? "Hech narsa topilmadi" : "Hali xomashyo yo'q"}</b>
              <span>{ingredients.length ? "Boshqa nom bilan qidirib ko'ring." : "Birinchi xomashyoni qo'shing."}</span>
            </div>
          ) : (
            <div className="ingredient-grid">
              {filtered.map((ing) => {
                const low = Number(ing.stockQty) <= Number(ing.lowStockThreshold);
                return (
                  <div className={`ingredient-tile ${low ? "low" : ""}`} key={ing.id}>
                    <div className="ing-top">
                      <div>
                        <div className="ing-name">{ing.name}</div>
                        {ing.barcode && <div className="ing-barcode">{ing.barcode}</div>}
                      </div>
                      {low && <span className="low-badge"><AlertTriangle size={12} /> Kam</span>}
                    </div>
                    <div className="ing-stock">{fmt(ing.stockQty)}<small>{UNIT_LABEL[ing.unit]}</small></div>
                    <div className="ing-threshold">Chegara: {fmt(ing.lowStockThreshold)} {UNIT_LABEL[ing.unit]}</div>
                    <div className="ing-actions">
                      <button onClick={() => setModal({ type: "receiving", ingredient: ing })}><PackagePlus size={14} /> Kirim</button>
                      <button onClick={() => setModal({ type: "movement", ingredient: ing, direction: "out" })}><PackageMinus size={14} /> Sarf</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {modal?.type === "add" && <AddIngredientModal prefill={modal.prefill} onClose={() => setModal(null)} onSave={addIngredient} />}
      {modal?.type === "movement" && (
        <MovementModal ingredient={modal.ingredient} direction={modal.direction} onClose={() => setModal(null)} onSave={saveMovement} />
      )}
      {modal?.type === "receiving" && (
        <ReceivingWorkspace
          ingredients={ingredients}
          initialIngredient={modal.ingredient}
          onClose={() => setModal(null)}
          onIngredientUpdated={applyIngredientUpdate}
          onCreateIngredient={addIngredient}
          notify={notify}
        />
      )}
      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}
