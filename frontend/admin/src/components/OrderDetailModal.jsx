import React from "react";
import { X, Ban, CheckCircle2 } from "lucide-react";
import { money, liveStatusMeta } from "../data/mockData";

const TERMINAL_STATUSES = ["delivered", "cancelled"];
// "Yetkazib berish" (delivery) buyurtmasini faqat kuryerning o'zi yakunlashi kerak —
// backend buni admin uchun ham taqiqlaydi (Order.advance). Shuning uchun admin faqat
// "Restoranda" va "Olib ketish" buyurtmalarini qo'lda yakunlay oladi.
const COMPLETABLE_TYPES = ["dine_in", "pickup"];

const ORDER_TYPE_LABEL = { delivery: "Yetkazib berish", pickup: "Olib ketish", dine_in: "Restoranda" };
const PAYMENT_LABEL = { cash: "Naqd pul", card: "Karta", mixed: "Aralash", click: "Click", payme: "Payme" };

export default function OrderDetailModal({ order, onClose, onRequestCancel, onRequestComplete }) {
  const meta = liveStatusMeta[order.status] || { label: order.status, cls: "new" };
  const cancellable = !TERMINAL_STATUSES.includes(order.status);
  const completable = cancellable && COMPLETABLE_TYPES.includes(order.orderType);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="eyebrow">BUYURTMA</div><h2>{order.id}</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="set-field"><label>HOLATI</label><span className={`status-badge ${meta.cls}`} style={{ width: "fit-content" }}><i />{meta.label}</span></div>
        <div className="set-field"><label>MIJOZ</label><div>{order.customerName}{order.phone ? ` — ${order.phone}` : ""}</div></div>
        <div className="set-field"><label>TURI</label><div>{ORDER_TYPE_LABEL[order.orderType] || order.orderType}{order.tableNumber ? ` — Stol ${order.tableNumber}` : ""}</div></div>
        {order.address && <div className="set-field"><label>MANZIL</label><div>{order.address}</div></div>}
        {order.courierName && <div className="set-field"><label>KURYER</label><div>{order.courierName}</div></div>}
        {order.waiterName && <div className="set-field"><label>AFITSANT</label><div>{order.waiterName}</div></div>}
        <div className="set-field"><label>MANBA</label><div>{order.sourceLabel}</div></div>
        {order.preparedByName && <div className="set-field"><label>TAYYORLADI</label><div>{order.preparedByName}</div></div>}
        {order.handedOverByName && <div className="set-field"><label>TOPSHIRDI</label><div>{order.handedOverByName}</div></div>}
        <div className="set-field">
          <label>MAHSULOTLAR</label>
          <div className="table-wrap" style={{ border: "1px solid var(--line)", borderRadius: 10 }}>
            <table className="data-table">
              <tbody>
                {(order.items || []).map((item, i) => (
                  <tr key={i}>
                    <td>{item.name}</td>
                    <td>{item.quantity} x {money(item.price)}</td>
                    <td><b>{money(item.price * item.quantity)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="set-row"><span>Mahsulotlar</span><b>{money(order.subtotal)}</b></div>
        {order.deliveryFee > 0 && <div className="set-row"><span>Yetkazib berish</span><b>{money(order.deliveryFee)}</b></div>}
        <div className="set-row"><span>Jami</span><b className="price-strong">{money(order.total)}</b></div>
        <div className="set-row"><span>To'lov</span><b>{PAYMENT_LABEL[order.paymentMethod] || order.paymentMethod} — {order.paymentStatus}</b></div>
        {(cancellable || completable) && (onRequestCancel || onRequestComplete) && (
          <div className="modal-actions">
            {cancellable && onRequestCancel && (
              <button type="button" className="btn btn-ghost" onClick={() => onRequestCancel(order)}>
                <Ban size={14} /> Bekor qilish
              </button>
            )}
            {completable && onRequestComplete && (
              <button type="button" className="btn btn-primary" onClick={() => onRequestComplete(order)}>
                <CheckCircle2 size={14} /> Yakunlash
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
