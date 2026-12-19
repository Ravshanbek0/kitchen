import React, { useEffect, useState } from "react";
import { X, Wallet, CreditCard, Layers, Check, AlertCircle, Phone, MapPin, Bike, Printer, ArrowRight } from "lucide-react";
import { formatMoney, getOrderTotal, statusMeta } from "../data/mockData";
import { api } from "../api";

function ModalFrame({ children, className = "", onClose }) {
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><div className={`modal ${className}`}>{children}</div></div>;
}

export function CheckoutModal({ total, customer, payment, onPaymentChange, onClose, onConfirm }) {
  const methods = [{ name: "Naqd pul", Icon: Wallet }, { name: "Click", Icon: CreditCard }, { name: "Payme", Icon: CreditCard }];
  const [received, setReceived] = useState(0);
  const isCash = payment === "Naqd pul";
  const change = received - total;
  const quickCash = [50000, 100000, 200000, 500000];
  const canConfirm = !isCash || received >= total;
  return (
    <ModalFrame className="checkout-modal" onClose={onClose}>
      <div className="modal-head"><div><div className="eyebrow">BUYURTMANI YAKUNLASH</div><h2>To‘lovni tasdiqlash</h2></div><button className="modal-close" onClick={onClose}><X /></button></div>
      <div className="checkout-total"><span>To‘lanadigan summa</span><strong>{formatMoney(total)}</strong></div>
      <div className="section-mini-title">TO‘LOV USULINI TANLANG</div>
      <div className="payment-options">{methods.map(({ name, Icon }) => <button key={name} onClick={() => onPaymentChange(name)} className={payment === name ? "payment-selected" : ""}><Icon size={20} /><b>{name}</b>{name !== "Naqd pul" && <small>Demo</small>}{payment === name && <Check size={16} />}</button>)}</div>
      {isCash && <div className="tender">
        <div className="section-mini-title">QABUL QILINGAN NAQD</div>
        <div className="tender-quick"><button className={received === total ? "on" : ""} onClick={() => setReceived(total)}>Aniq summa</button>{quickCash.map(value => <button key={value} className={received === value ? "on" : ""} onClick={() => setReceived(value)}>{new Intl.NumberFormat("uz-UZ").format(value)}</button>)}</div>
        <div className="tender-input"><input type="number" min="0" inputMode="numeric" placeholder="Qo‘lda kiritish" value={received || ""} onChange={e => setReceived(Math.max(0, Number(e.target.value)))} /><span>so‘m</span></div>
        <div className={`tender-change ${change < 0 ? "short" : ""}`}><span>{change < 0 ? "Yetishmayapti" : "Qaytim"}</span><strong>{formatMoney(Math.abs(change))}</strong></div>
      </div>}
      <div className="checkout-customer"><span>MIJOZ</span><b>{customer.name || "Ism kiritilmagan"} · {customer.phone || "—"}</b></div>
      <div className="demo-warning"><AlertCircle size={16} /> Bu sinov rejimi. Haqiqiy pul yechilmaydi.</div>
      <div className="modal-actions"><button className="secondary-btn" onClick={onClose}>Ortga</button><button className="primary-btn" onClick={() => onConfirm(isCash ? Math.max(0, change) : 0)} disabled={!canConfirm}>Buyurtmani tasdiqlash <Check size={17} /></button></div>
    </ModalFrame>
  );
}

// Oshxona "Tayyorlanmoqda" bosqichida bitta tugma bilan to'g'ridan-to'g'ri "Tayyor"ga
// o'tkazib bo'lmaydi endi — bu yerda har bir mahsulot alohida KDS bo'limida belgilanadi.
// Shuning uchun bu modalda advance tugmasi faqat "Yangi" (qabul qilish) va "Tayyor" (topshirish)
// bosqichlarida, va faqat shu amalga ruxsati bor rol uchun ko'rinadi.
function canAdvanceHere(order, role) {
  if (role === "restaurant_admin") return true;
  if (order.status === "new") return role === "kitchen";
  if (order.status === "ready") return order.type === "Olib ketish" ? role === "cashier" : false;
  return false;
}

export function OrderDetailsModal({ order, role, onClose, onAdvance, onPrint, onCancel }) {
  if (!order) return null;
  const steps = [
    ["Buyurtma qabul qilindi", true],
    ["Tayyorlanmoqda", order.status !== "new"],
    ["Tayyor", ["ready", "handed"].includes(order.status)],
    ["Topshirildi", order.status === "handed"],
  ];
  const showAdvance = order.status !== "handed" && order.status !== "preparing" && canAdvanceHere(order, role);
  return (
    <ModalFrame className="details-modal" onClose={onClose}>
      <div className="modal-head"><div><div className="eyebrow">BUYURTMA MA’LUMOTI</div><h2>{order.id}</h2></div><button className="modal-close" onClick={onClose}><X /></button></div>
      <div className="detail-status-line"><span className={`status-badge ${statusMeta[order.status].cls}`}>{statusMeta[order.status].label}</span><span>{order.time} · {order.type}</span></div>
      <div className="detail-columns">
        <div>
          <h4>Mahsulotlar</h4>
          {order.items.map((item) => (
            <div className="detail-product" key={item.index ?? item.name}>
              <span>{item.qty} × {item.name}{order.status === "preparing" && (item.ready ? <span className="item-ready-tag"> · tayyor</span> : <span className="item-pending-tag"> · tayyorlanmoqda</span>)}</span>
              <b>{formatMoney(item.qty * item.price)}</b>
            </div>
          ))}
          <div className="detail-total"><span>Jami</span><b>{formatMoney(getOrderTotal(order))}</b></div>
          <h4 className="detail-h4">Buyurtma tarixi</h4>
          <div className="timeline">{steps.map(([label, done]) => <div key={label}><i className={done ? "done" : ""} /><b>{label}</b><small>{done ? "Bajarildi" : "Kutilmoqda"}</small></div>)}</div>
          {(order.preparedByName || order.handedOverByName) && (
            <div className="detail-audit">
              {order.preparedByName && <span>Tayyorladi: <b>{order.preparedByName}</b></span>}
              {order.handedOverByName && <span>Topshirdi: <b>{order.handedOverByName}</b></span>}
            </div>
          )}
        </div>
        <div className="detail-side">
          <h4>Mijoz</h4><b>{order.name}</b><p><Phone size={14} />{order.phone}</p><p><MapPin size={14} />{order.address}</p>
          <h4>To‘lov</h4><p><Wallet size={14} />{order.payment}</p>
          <h4>Kuryer</h4><p><Bike size={14} />{order.courier}</p>
          {order.note && <div className="detail-note"><b>Izoh</b><p>{order.note}</p></div>}
        </div>
      </div>
      <div className="modal-actions detail-actions">
        <button className="secondary-btn" onClick={onPrint}><Printer size={16} /> Chek chiqarish</button>
        {showAdvance && <button className="primary-btn" onClick={onAdvance}>{order.status === "ready" ? "Mijozga topshirish" : statusMeta[order.status].next} <ArrowRight size={16} /></button>}
        {order.status !== "handed" && <button className="cancel-order-btn" onClick={onCancel}>Bekor qilish</button>}
      </div>
    </ModalFrame>
  );
}

export function PayTableModal({ table, onClose, onConfirm }) {
  const [orders, setOrders] = useState(null);
  const [mode, setMode] = useState("cash");
  const [cashAmount, setCashAmount] = useState(0);
  const [cardAmount, setCardAmount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const billTotal = table.openTotal || 0;
  const alreadyPaid = table.openPaid || 0;
  const remaining = Math.max(0, billTotal - alreadyPaid);

  useEffect(() => {
    api.tableOrders(table.id).then(setOrders).catch(() => setOrders([]));
  }, [table.id]);

  useEffect(() => {
    if (mode === "cash") { setCashAmount(remaining); setCardAmount(0); }
    else if (mode === "card") { setCashAmount(0); setCardAmount(remaining); }
    else { setCashAmount(remaining); setCardAmount(0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const entered = cashAmount + cardAmount;
  const isPartial = entered > 0 && entered < remaining;
  // Afitsant hali taomni oshxonadan olmagan bo'lsa (placed/preparing/ready) — kassir
  // to'lovni yakunlay olmaydi, backend ham shu holatni 409 bilan rad etadi.
  const notPickedUp = orders?.some((o) => ["placed", "preparing", "ready"].includes(o.status));
  const canConfirm = entered > 0 && entered <= remaining && !busy && !notPickedUp;

  const confirm = async () => {
    setBusy(true); setError("");
    try {
      await onConfirm(table, { cashAmount, cardAmount });
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
      setBusy(false);
    }
  };

  return (
    <ModalFrame className="checkout-modal pay-table-modal" onClose={onClose}>
      <div className="modal-head">
        <div><div className="eyebrow">STOL {table.number}{table.zone ? ` · ${table.zone}` : ""}</div><h2>To‘lovni qabul qilish</h2></div>
        <button className="modal-close" onClick={onClose}><X /></button>
      </div>

      <div className="detail-product-list">
        {orders === null && <div className="empty-state">Yuklanmoqda...</div>}
        {orders?.map((order) => {
          const pending = ["placed", "preparing", "ready"].includes(order.status);
          return (
            <div key={order.id} style={{ marginBottom: 14 }}>
              <div className="section-mini-title">
                {order.id}{order.waiterName ? ` · ${order.waiterName}` : ""}
                {pending && <span style={{ color: "var(--danger, #d64545)", fontWeight: 600 }}> · {order.statusLabel}</span>}
              </div>
              {order.items.map((item, idx) => (
                <div className="detail-product" key={idx}><span>{item.quantity ?? item.qty} × {item.name}</span><b>{formatMoney((item.quantity ?? item.qty) * item.price)}</b></div>
              ))}
            </div>
          );
        })}
      </div>

      {notPickedUp && (
        <div className="demo-warning"><AlertCircle size={16} /> Afitsant hali taomni oshxonadan olmagan — avval taom olib kelinsin, keyin to‘lovni qabul qiling.</div>
      )}

      <div className="pay-summary">
        <div><span>Jami hisob</span><b>{formatMoney(billTotal)}</b></div>
        {alreadyPaid > 0 && <div><span>Avval to‘langan</span><b>{formatMoney(alreadyPaid)}</b></div>}
        <div className="pay-summary-remaining"><span>To‘lanishi kerak</span><strong>{formatMoney(remaining)}</strong></div>
      </div>

      <div className="section-mini-title">TO‘LOV USULI</div>
      <div className="payment-options">
        <button className={mode === "cash" ? "payment-selected" : ""} onClick={() => setMode("cash")}><Wallet size={20} /><b>Naqd</b>{mode === "cash" && <Check size={16} />}</button>
        <button className={mode === "card" ? "payment-selected" : ""} onClick={() => setMode("card")}><CreditCard size={20} /><b>Karta</b>{mode === "card" && <Check size={16} />}</button>
        <button className={mode === "mixed" ? "payment-selected" : ""} onClick={() => setMode("mixed")}><Layers size={20} /><b>Aralash</b>{mode === "mixed" && <Check size={16} />}</button>
      </div>

      {mode === "mixed" ? (
        <div className="mixed-pay-fields">
          <div className="field"><Wallet size={16} /><input type="number" min="0" inputMode="numeric" placeholder="Naqd miqdori" value={cashAmount || ""} onChange={(e) => setCashAmount(Math.max(0, Number(e.target.value)))} /><span>so‘m</span></div>
          <div className="field"><CreditCard size={16} /><input type="number" min="0" inputMode="numeric" placeholder="Karta miqdori" value={cardAmount || ""} onChange={(e) => setCardAmount(Math.max(0, Number(e.target.value)))} /><span>so‘m</span></div>
        </div>
      ) : (
        <div className="tender">
          <div className="tender-quick"><button className="on" onClick={() => (mode === "cash" ? setCashAmount(remaining) : setCardAmount(remaining))}>To‘liq summa</button></div>
          <div className="tender-input">
            <input type="number" min="0" inputMode="numeric" placeholder="Qo‘lda kiritish" value={(mode === "cash" ? cashAmount : cardAmount) || ""} onChange={(e) => (mode === "cash" ? setCashAmount(Math.max(0, Number(e.target.value))) : setCardAmount(Math.max(0, Number(e.target.value))))} />
            <span>so‘m</span>
          </div>
        </div>
      )}

      <div className={`tender-change ${entered > remaining ? "short" : ""}`}>
        <span>{entered > remaining ? "Hisobdan ortiqcha" : isPartial ? "Qoldiq (keyinroq)" : "Kiritildi"}</span>
        <strong>{formatMoney(entered > remaining ? entered - remaining : isPartial ? remaining - entered : entered)}</strong>
      </div>
      {isPartial && <div className="demo-warning"><AlertCircle size={16} /> Qisman to‘lov — stol band bo‘lib qoladi.</div>}
      {error && <div className="demo-warning"><AlertCircle size={16} /> {error}</div>}

      <div className="modal-actions"><button className="secondary-btn" onClick={onClose}>Ortga</button><button className="primary-btn" onClick={confirm} disabled={!canConfirm}>{isPartial ? "Qisman to‘lovni qabul qilish" : "To‘lovni yakunlash"} <Check size={17} /></button></div>
    </ModalFrame>
  );
}

export function CancelOrderModal({ reason, onReasonChange, onClose, onConfirm }) {
  return <ModalFrame className="cancel-modal" onClose={onClose}>
    <div className="modal-head"><div><div className="eyebrow">BUYURTMANI BEKOR QILISH</div><h2>Sababini ko‘rsating</h2></div><button className="modal-close" onClick={onClose}><X /></button></div>
    <textarea className="cancel-text" placeholder="Bekor qilish sababi..." value={reason} onChange={e => onReasonChange(e.target.value)} />
    <div className="modal-actions"><button className="secondary-btn" onClick={onClose}>Ortga</button><button className="danger-btn" onClick={onConfirm} disabled={!reason.trim()}>Bekor qilishni tasdiqlash</button></div>
  </ModalFrame>;
}
