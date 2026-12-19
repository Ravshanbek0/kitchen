import React, { useState } from "react";
import { Search, X, ClipboardList, Radio, Bike, Ban, CheckCircle2 } from "lucide-react";
import { money, liveStatusMeta } from "../data/mockData";
import OrderDetailModal from "../components/OrderDetailModal";

const TERMINAL_STATUSES = ["delivered", "cancelled"];
// "Yetkazib berish" (delivery) buyurtmasini faqat kuryerning o'zi yakunlashi kerak —
// backend buni admin uchun ham taqiqlaydi (Order.advance). Shuning uchun admin faqat
// "Restoranda" va "Olib ketish" buyurtmalarini qo'lda yakunlay oladi.
const COMPLETABLE_TYPES = ["dine_in", "pickup"];

const tabs = [
  { id: "all", label: "Barchasi" },
  { id: "placed", label: "Yangi" },
  { id: "preparing", label: "Tayyorlanmoqda" },
  { id: "ready", label: "Tayyor" },
  { id: "accepted,on_the_way", label: "Yo‘lda" },
  { id: "delivered", label: "Yakunlandi" },
  { id: "cancelled", label: "Bekor qilindi" },
];

const ORDER_TYPE_LABEL = { delivery: "Yetkazib berish", pickup: "Olib ketish", dine_in: "Restoranda" };
const PAYMENT_LABEL = { cash: "Naqd pul", card: "Karta", mixed: "Aralash", click: "Click", payme: "Payme" };

function formatTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}

function CancelOrderModal({ order, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(order);
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="eyebrow">BUYURTMANI BEKOR QILISH</div><h2>{order.id}</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <p>Bu buyurtmani bekor qilasizmi? Bu amalni qaytarib bo'lmaydi.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Yo'q, qoldirish</button>
          <button type="button" className="btn btn-primary" onClick={confirm} disabled={busy}>
            <Ban size={14} /> {busy ? "Bekor qilinmoqda..." : "Ha, bekor qilish"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CompleteOrderModal({ order, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const confirm = async () => {
    setBusy(true); setError("");
    try {
      await onConfirm(order);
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
          <div><div className="eyebrow">BUYURTMANI YAKUNLASH</div><h2>{order.id}</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <p>Bu buyurtma mijozga berilgan deb belgilanadi va qolgan bosqichlar (tayyorlash, topshirish) avtomatik yakunlanadi. Faqat haqiqatda topshirilgan bo'lsa tasdiqlang.</p>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Yo'q, qoldirish</button>
          <button type="button" className="btn btn-primary" onClick={confirm} disabled={busy}>
            <CheckCircle2 size={14} /> {busy ? "Yakunlanmoqda..." : "Ha, yakunlangan"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Orders({ liveOrders = [], liveConnected = false, onCancel, onComplete }) {
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);

  const activeStatuses = tab === "all" ? null : tab.split(",");
  const shown = liveOrders.filter((o) =>
    (!activeStatuses || activeStatuses.includes(o.status)) &&
    `${o.id} ${o.customerName} ${o.phone}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">SAVDO NAZORATI</div>
          <h1>Buyurtmalar <span className="dot">.</span></h1>
          <p>Restoraningizdagi barcha buyurtmalarni jonli kuzating.</p>
        </div>
        <div className="chip-date">
          <ClipboardList size={15} /> {liveOrders.length} ta buyurtma
          <span className={`live-indicator ${liveConnected ? "" : "off"}`} style={{ marginLeft: 10 }}><i className="live-dot" />{liveConnected ? "Jonli" : "Ulanmoqda..."}</span>
        </div>
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <div className="filter-tabs">
            {tabs.map((t) => <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>{t.label}</button>)}
          </div>
          <div className="search-box"><Search size={16} /><input placeholder="Buyurtma, mijoz yoki telefon..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          {liveOrders.length === 0 && !liveConnected ? (
            <div className="live-empty"><Radio size={20} style={{ marginBottom: 8, opacity: 0.6 }} /><div>Backend bilan ulanish kutilmoqda...</div></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>BUYURTMA</th><th>MIJOZ</th><th>TURI</th><th>KURYER/STOL</th><th>VAQT</th><th>TO‘LOV</th><th>SUMMA</th><th>HOLATI</th><th /></tr></thead>
              <tbody>
                {shown.map((o) => {
                  const meta = liveStatusMeta[o.status] || { label: o.status, cls: "new" };
                  return (
                    <tr key={o.id}>
                      <td><b>{o.id}</b></td>
                      <td><div className="cell-user"><b>{o.customerName}</b><small>{o.phone || "—"}</small></div></td>
                      <td><span className="type-tag">{ORDER_TYPE_LABEL[o.orderType] || o.orderType}</span>{o.source !== "cashier" && <span className={`source-tag src-${o.source}`}>{o.sourceLabel}</span>}</td>
                      <td>
                        {o.courierName ? <span className="courier-chip"><Bike size={13} />{o.courierName}</span>
                          : o.tableNumber ? <span className="courier-chip">Stol {o.tableNumber}</span>
                          : <span className="courier-chip unassigned">—</span>}
                      </td>
                      <td>{formatTime(o.createdAt)}</td>
                      <td>{PAYMENT_LABEL[o.paymentMethod] || o.paymentMethod}</td>
                      <td><b>{money(o.total)}</b></td>
                      <td><span className={`status-badge ${meta.cls}`}><i />{meta.label}</span></td>
                      <td style={{ display: "flex", gap: 6 }}>
                        <button className="row-btn" onClick={() => setViewing(o)}>Ko‘rish</button>
                        {!TERMINAL_STATUSES.includes(o.status) && COMPLETABLE_TYPES.includes(o.orderType) && onComplete && (
                          <button className="row-btn" title="Buyurtmani yakunlash" onClick={() => setCompleteTarget(o)}>
                            <CheckCircle2 size={13} />
                          </button>
                        )}
                        {!TERMINAL_STATUSES.includes(o.status) && onCancel && (
                          <button className="row-btn" title="Buyurtmani bekor qilish" onClick={() => setCancelTarget(o)}>
                            <Ban size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {liveOrders.length > 0 && !shown.length && <div style={{ padding: "40px", textAlign: "center", color: "#9aa093", fontSize: 12 }}>Buyurtma topilmadi.</div>}
        </div>
      </div>

      {viewing && (
        <OrderDetailModal
          order={viewing}
          onClose={() => setViewing(null)}
          onRequestCancel={onCancel ? (o) => { setViewing(null); setCancelTarget(o); } : undefined}
          onRequestComplete={onComplete ? (o) => { setViewing(null); setCompleteTarget(o); } : undefined}
        />
      )}
      {cancelTarget && <CancelOrderModal order={cancelTarget} onClose={() => setCancelTarget(null)} onConfirm={onCancel} />}
      {completeTarget && <CompleteOrderModal order={completeTarget} onClose={() => setCompleteTarget(null)} onConfirm={onComplete} />}
    </div>
  );
}
