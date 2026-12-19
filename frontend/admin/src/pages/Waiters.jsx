import React, { useMemo, useState } from "react";
import { UtensilsCrossed, Plus, X, KeyRound, User as UserIcon, Phone, Power, Check, Ban, BarChart3, ChevronRight, ChevronLeft } from "lucide-react";
import InviteBox from "../components/InviteBox";
import ResetPasswordModal from "../components/ResetPasswordModal";
import OrderDetailModal from "../components/OrderDetailModal";
import { computeWaiterStats, computeWaiterOrderHistory } from "../selectors";
import { money, liveStatusMeta } from "../data/mockData";

const ORDER_TYPE_LABEL = { delivery: "Yetkazib berish", pickup: "Olib ketish", dine_in: "Restoranda" };
// Brauzerning Intl/ICU ma'lumotlarida "uz-UZ" uchun to'liq oy/kun nomlari ko'pincha
// yo'q (toLocaleDateString inglizcha qisqartmaga tushib qoladi) — shuning uchun
// Dashboard'dagi kabi o'zbekcha nomlar qo'lda ro'yxatlanadi.
const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const UZ_WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}

function formatDayHeading(date) {
  const label = `${date.getDate()}-${UZ_MONTHS[date.getMonth()]}, ${UZ_WEEKDAYS[date.getDay()]}`;
  const diffDays = Math.round((new Date().setHours(0, 0, 0, 0) - date.getTime()) / 86400000);
  if (diffDays === 0) return `Bugun · ${label}`;
  if (diffDays === 1) return `Kecha · ${label}`;
  return label;
}

// Afitsantning umumiy ma'lumoti va xizmat tarixi — modal emas, sahifa ichidagi
// alohida ko'rinish (Payme/bank ko'chirmasi kabi: sana bo'yicha guruhlangan ro'yxat,
// har bir buyurtma ustiga bosilsa uning to'liq kartasi ochiladi).
function WaiterDetailView({ waiter, stats, history, onBack, onOpenOrder }) {
  return (
    <div>
      <button className="row-btn" style={{ marginBottom: 14 }} onClick={onBack}><ChevronLeft size={14}/> Afitsantlarga qaytish</button>

      <div className="staff-profile">
        <div className="courier-avatar" style={{ width: 54, height: 54, fontSize: 18 }}>
          {waiter.displayName.split(" ").map((x) => x[0]).join("").slice(0, 2)}
        </div>
        <div className="staff-profile-info">
          <h2>{waiter.displayName}</h2>
          <small>@{waiter.username}{waiter.phone ? ` · ${waiter.phone}` : ""} · #{waiter.id}</small>
        </div>
        <span className={`c-status ${waiter.isActive ? "online" : "offline"}`}><span className="status-dot" />{waiter.isActive ? "Faol" : "O'chirilgan"}</span>
      </div>

      <div className="staff-profile-stats">
        <div><b>{stats.totalOrders}</b><small>jami mijoz</small></div>
        <div><b>{money(stats.totalRevenue)}</b><small>jami xizmat summasi</small></div>
      </div>

      {history.length ? history.map((day) => (
        <div className="statement-day" key={day.date.getTime()}>
          <div className="statement-day-head">
            <span>{formatDayHeading(day.date)}</span>
            <b>{day.count} ta · {money(day.revenue)}</b>
          </div>
          <div className="statement-list">
            {day.orders.map((o) => {
              const meta = liveStatusMeta[o.status] || { label: o.status, cls: "new" };
              return (
                <button className="statement-row" key={o.id} onClick={() => onOpenOrder(o)}>
                  <div className="sr-main">
                    <b>{o.id}</b>
                    <small>{formatTime(o.createdAt)} · {o.customerName || (o.tableNumber ? `Stol ${o.tableNumber}` : ORDER_TYPE_LABEL[o.orderType])}</small>
                  </div>
                  <div className="sr-amount">
                    <b>{money(o.total)}</b>
                    <span className={`status-badge ${meta.cls}`}><i />{meta.label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )) : <div className="empty-state"><BarChart3 size={28}/><b>Hali xizmat tarixi yo'q</b><p>Bu afitsant hali birorta buyurtmaga xizmat ko'rsatmagan.</p></div>}
    </div>
  );
}

const emptyForm = { username: "", password: "", displayName: "", phone: "" };

function AddWaiterModal({ onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const valid = form.username.trim().length >= 3 && form.password.length >= 4 && form.displayName.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave(form);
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
          <div><div className="eyebrow">AFITSANTLAR</div><h2>Yangi afitsant qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label><UserIcon size={13}/> ISM FAMILIYA</label><input className="input" placeholder="Masalan: Dilnoza Yusupova" value={form.displayName} onChange={(e) => set("displayName", e.target.value)} autoFocus/></div>
          <div className="set-field"><label><Phone size={13}/> TELEFON (ixtiyoriy)</label><input className="input" placeholder="+998 90 123 45 67" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="set-field"><label><UserIcon size={13}/> LOGIN</label><input className="input" placeholder="afitsant_login" value={form.username} onChange={(e) => set("username", e.target.value)} /></div>
          <div className="set-field"><label><KeyRound size={13}/> PAROL</label><input className="input" type="text" placeholder="kamida 4 ta belgi" value={form.password} onChange={(e) => set("password", e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Afitsantni qo'shish"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Waiters({ waiters, liveOrders, onToggle, onAdd, onReject, onResetPassword, loading }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [resetting, setResetting] = useState(null);
  const [openWaiter, setOpenWaiter] = useState(null);
  const [viewingOrder, setViewingOrder] = useState(null);
  const pending = waiters.filter((w) => !w.isApproved);
  const approved = waiters.filter((w) => w.isApproved);
  const online = approved.filter((w) => w.isActive).length;
  const statsByWaiter = useMemo(() => {
    const stats = computeWaiterStats(liveOrders || [], waiters);
    return new Map(stats.map((s) => [s.id, s]));
  }, [liveOrders, waiters]);
  const openWaiterHistory = useMemo(
    () => (openWaiter ? computeWaiterOrderHistory(liveOrders || [], openWaiter.id) : []),
    [liveOrders, openWaiter]
  );

  if (openWaiter) {
    return (
      <div>
        <WaiterDetailView
          waiter={openWaiter}
          stats={statsByWaiter.get(openWaiter.id) || { totalOrders: 0, totalRevenue: 0 }}
          history={openWaiterHistory}
          onBack={() => setOpenWaiter(null)}
          onOpenOrder={setViewingOrder}
        />
        {viewingOrder && <OrderDetailModal order={viewingOrder} onClose={() => setViewingOrder(null)} />}
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">ZAL JAMOASI</div>
          <h1>Afitsantlar <span className="dot">.</span></h1>
          <p>Zalda xizmat ko'rsatadigan, stollarga buyurtma oladigan xodimlar — "Afitsant" ilovasiga kiradi.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="chip-date"><UtensilsCrossed size={15} /> {online} ta faol</div>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Afitsant qo'shish</button>
        </div>
      </div>

      <InviteBox role="waiter" roleLabel="Afitsant" />

      {pending.length > 0 && (
        <div className="pending-list">
          {pending.map((w) => (
            <div className="pending-row" key={w.id}>
              <div className="pr-info"><b>{w.displayName}</b><small>@{w.username}{w.phone ? ` · ${w.phone}` : ""} · o'zi ro'yxatdan o'tgan, tasdiqlash kutilmoqda</small></div>
              <div className="pr-actions">
                <button className="btn btn-primary btn-sm" onClick={() => onToggle(w)}><Check size={14}/> Tasdiqlash</button>
                <button className="btn btn-ghost btn-sm" onClick={() => onReject(w)}><Ban size={14}/> Rad etish</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading ? <div className="empty-state">Yuklanmoqda...</div> : !approved.length ? (
        <div className="empty-state">
          <UtensilsCrossed size={28}/>
          <b>Hali afitsant yo'q</b>
          <p>Birinchi afitsantingizni qo'shing — unga login va parol bering, yoki yuqoridagi QR/havolani bering, u o'zi ro'yxatdan o'tadi.</p>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Afitsant qo'shish</button>
        </div>
      ) : (
        <div className="courier-grid">
          {approved.map((w) => (
            <div className="courier-card" key={w.id}>
              <div className="courier-head">
                <div className="courier-avatar">{w.displayName.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
                <div className="ch-info"><b>{w.displayName}</b><small>@{w.username}{w.phone ? ` · ${w.phone}` : ""}</small></div>
                <span className={`c-status ${w.isActive ? "online" : "offline"}`}><span className="status-dot" />{w.isActive ? "Faol" : "O'chirilgan"}</span>
              </div>
              <button className="waiter-stats" onClick={() => setOpenWaiter(w)}>
                <span className="ws-info"><BarChart3 size={13}/> <b>{statsByWaiter.get(w.id)?.totalOrders || 0}</b> ta mijozga xizmat qildi</span>
                <span className="ws-link">Batafsil <ChevronRight size={13}/></span>
              </button>
              <div className="courier-foot">
                <div className="cf-earn"><b>#{w.id}</b><small>Afitsant ID</small></div>
                <button className="row-btn" onClick={() => setResetting(w)}><KeyRound size={13}/> Parol</button>
                <button className={`courier-toggle ${w.isActive ? "on" : ""}`} onClick={() => onToggle(w)}>
                  <Power size={14}/> {w.isActive ? "O'chirish" : "Qayta faollashtirish"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && <AddWaiterModal onClose={() => setModalOpen(false)} onSave={onAdd} />}
      {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} onSave={onResetPassword} />}
    </div>
  );
}
