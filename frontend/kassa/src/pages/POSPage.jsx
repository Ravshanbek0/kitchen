import React, { useState } from "react";
import { Search, SlidersHorizontal, Plus, Minus, Trash2, UserRound, Phone, MapPin, Bike, Package, Utensils, ShoppingBag, ArrowRight, CheckCircle2, Clock3, X, Armchair, Receipt, Check } from "lucide-react";
import { categories as fallbackCategories, formatMoney } from "../data/mockData";
import { PayTableModal } from "../components/Modal";

const TABLE_STATUS_LABEL = { free: "Bo'sh", occupied: "Band", payment_requested: "Hisob so'ralgan" };
const KITCHEN_STATUS_LABEL = { placed: "Yangi", preparing: "Tayyorlanmoqda", ready: "Tayyor", delivered: "Topshirildi" };

function TablePicker({ tables, onPick }) {
  return (
    <div className="table-picker">
      {tables.map((t) => (
        <button key={t.id} className={`table-chip ${t.status}`} onClick={() => onPick(t.id)}>
          <b>Stol {t.number}</b>
          <span>{t.zone || "Zal"}</span>
          <small>{TABLE_STATUS_LABEL[t.status] || t.status}</small>
        </button>
      ))}
      {!tables.length && <div className="empty-state" style={{ height: 120 }}><Armchair size={22} /><span>Stollar topilmadi</span></div>}
    </div>
  );
}

export default function POSPage({ products, categories, cart, category, onCategoryChange, query, onQueryChange, onAdd, onQtyChange, type, onTypeChange, customer, onCustomerChange, tables = [], tableId, onTableChange, tableOpenOrders = [], onPayTable, onRequestPayment, note, onNoteChange, discount, onDiscountChange, subtotal, total, onCheckout, onClear, held = [], onHold, onResume, onRemoveHeld, pickupTime, onPickupTimeChange }) {
  const [paying, setPaying] = useState(false);
  const categoryList = categories && categories.length ? categories : fallbackCategories;
  const filtered = products.filter(p => (category === "Barchasi" || p.cat === category) && (p.name.toLowerCase().includes(query.toLowerCase()) || p.desc.toLowerCase().includes(query.toLowerCase())));
  const types = [{ name: "Yetkazib berish", Icon: Bike }, { name: "Olib ketish", Icon: Package }, { name: "Restoranda", Icon: Utensils }];
  const cartQty = (id) => cart.find(item => item.id === id)?.qty || 0;
  const units = cart.reduce((sum, item) => sum + item.qty, 0);

  const isDineIn = type === "Restoranda";
  const selectedTable = isDineIn ? tables.find(t => t.id === tableId) : null;
  const existingTotal = tableOpenOrders.reduce((sum, o) => sum + o.total, 0);
  const existingPaid = tableOpenOrders.reduce((sum, o) => sum + (o.paidAmount || 0), 0);
  const remainingBill = Math.max(0, existingTotal - existingPaid);
  const grandTotal = existingTotal + total;

  const mainLabel = isDineIn ? "Buyurtma yuborish" : "To'lovga o'tish";
  const mainDisabled = !cart.length || (isDineIn && !tableId);

  return <div className="workspace">
    <div className="pos-layout">
      <section className="catalog">
        <div className="catalog-tools"><div className="searchbox"><Search size={18} /><input id="pos-search" placeholder="Taom yoki ichimlik qidirish..." value={query} onChange={e => onQueryChange(e.target.value)} /><kbd>⌘ K</kbd></div><button className="filter-btn" title="Filtrni tozalash" onClick={() => { onCategoryChange("Barchasi"); onQueryChange(""); }}><SlidersHorizontal size={17} /></button></div>
        <div className="category-row">{categoryList.map(item => <button key={item} onClick={() => onCategoryChange(item)} className={`category-pill ${category === item ? "selected" : ""}`}>{item}</button>)}</div>
        <div className="product-grid">{filtered.map(product => { const qty = cartQty(product.id); return <button className={`product-card ${qty ? "in-cart" : ""}`} key={product.id} onClick={() => onAdd(product)}><div className="product-image"><img src={product.img} alt={product.name} loading="lazy" />{qty > 0 && <span className="in-cart-badge">{qty}</span>}<span className="add-product"><Plus size={20} /></span></div><div className="product-info"><div className="product-title">{product.name}</div><div className="product-desc">{product.desc}</div><div className="product-price">{formatMoney(product.price)}</div></div></button>; })}</div>
        {!filtered.length && <div className="empty-state"><Search size={28} /><b>Hech narsa topilmadi</b><span>Boshqa nom bilan qidirib ko‘ring.</span></div>}
      </section>
      <aside className="order-panel">
        <div className="order-panel-head">
          <h2>Buyurtma <span className="muted">{units ? `${units} ta` : "yangi"}</span></h2>
          <div className="order-head-actions">
            <button className="hold-btn" onClick={onHold} title="Kutishga qo‘yish"><Clock3 size={13} /> Kutish</button>
            <button className="clear-btn" onClick={onClear} title="Savatni tozalash"><Trash2 size={13} /></button>
          </div>
        </div>
        {held.length > 0 && <div className="held-row">{held.map(ticket => <div className="held-chip" key={ticket.ref}><button className="held-resume" onClick={() => onResume(ticket)}><b>{ticket.ref}</b><small>{ticket.units} ta · {ticket.at}</small></button><button className="held-x" title="O‘chirish" onClick={() => onRemoveHeld(ticket.ref)}><X size={12} /></button></div>)}</div>}
        <div className="order-type-tabs">{types.map(({ name, Icon }) => <button key={name} onClick={() => onTypeChange(name)} className={type === name ? "chosen" : ""}><Icon size={15} /><span>{name}</span></button>)}</div>

        {isDineIn && !tableId && <TablePicker tables={tables} onPick={onTableChange} />}

        {isDineIn && selectedTable && (
          <div className="table-session-head">
            <div><Armchair size={15} /><b>Stol {selectedTable.number}</b><span>{selectedTable.zone || "Zal"}</span></div>
            <button className="table-session-change" onClick={() => onTableChange(null)}>Boshqa stol</button>
          </div>
        )}

        {isDineIn && selectedTable && tableOpenOrders.length > 0 && (
          <div className="existing-order-block">
            <div className="section-mini-title">OLDIN YUBORILGAN · {formatMoney(existingTotal)}</div>
            {tableOpenOrders.map(o => (
              <div className="existing-order-group" key={o.id}>
                <div className="existing-order-tags">
                  {o.source === "waiter" && <span className="order-source-tag">{o.sourceLabel} yubordi</span>}
                  <span className={`kitchen-status-tag ${o.status}`}>Oshxona: {KITCHEN_STATUS_LABEL[o.status] || o.status}</span>
                </div>
                {o.items.map((item, idx) => (
                  <div className="detail-product" key={`${o.id}-${idx}`}><span>{item.quantity ?? item.qty} × {item.name}</span><b>{formatMoney((item.quantity ?? item.qty) * item.price)}</b></div>
                ))}
              </div>
            ))}
          </div>
        )}

        <div className="cart-list">{cart.length ? cart.map(item => <div className="cart-item" key={item.id}><div className="cart-product"><b>{item.name}</b><div className="qty-control"><button onClick={() => onQtyChange(item.id, -1)}><Minus size={12} /></button><b>{item.qty}</b><button onClick={() => onQtyChange(item.id, 1)}><Plus size={12} /></button><small>{formatMoney(item.price)}</small></div></div><div className="cart-line-total">{formatMoney(item.price * item.qty)}<button onClick={() => onQtyChange(item.id, -item.qty)} title="O‘chirish"><Trash2 size={13} /></button></div></div>) : <div className="cart-empty"><div className="empty-bag"><ShoppingBag size={19} /></div><b>Savat bo‘sh</b><span>Menyudan mahsulot tanlang</span></div>}</div>

        <div className="order-panel-bottom">
          {isDineIn ? null : (
            <div className="customer-fields">
              <div className="field"><UserRound size={16} /><input placeholder="Mijoz ismi" value={customer.name} onChange={e => onCustomerChange({ ...customer, name: e.target.value })} /></div>
              <div className="field"><Phone size={16} /><input placeholder="+998 __ ___ __ __" value={customer.phone} onChange={e => onCustomerChange({ ...customer, phone: e.target.value })} /></div>
              {type === "Yetkazib berish" && <div className="field"><MapPin size={16} /><input placeholder="Yetkazish manzili" value={customer.address} onChange={e => onCustomerChange({ ...customer, address: e.target.value })} /></div>}
              {type === "Olib ketish" && <div className="field"><Clock3 size={16} /><input type="time" placeholder="Olib ketish vaqti" value={pickupTime} onChange={e => onPickupTimeChange(e.target.value)} /></div>}
            </div>
          )}
          <textarea className="note-input" placeholder="Izoh (ixtiyoriy)..." value={note} onChange={e => onNoteChange(e.target.value)} rows={1} />

          <div className="totals">
            <div><span>Oraliq summa</span><b>{formatMoney(subtotal)}</b></div>
            <div className="discount-row"><span>Chegirma</span><label><input type="number" min="0" max={subtotal} value={discount || ""} placeholder="0" onChange={e => onDiscountChange(Math.min(subtotal, Math.max(0, Number(e.target.value))))} /> so‘m</label></div>
            {isDineIn && existingTotal > 0 && <div><span>Stol hisobi (oldingi)</span><b>{formatMoney(existingTotal)}</b></div>}
            <div className="total-line"><span>{isDineIn && existingTotal > 0 ? "Jami stol hisobi" : "Jami to'lov"}</span><strong>{formatMoney(isDineIn ? grandTotal : total)}</strong></div>
          </div>
          <button className="checkout-btn" onClick={onCheckout} disabled={mainDisabled}>{mainLabel} <ArrowRight size={18} /></button>
          {isDineIn && selectedTable && remainingBill > 0 && (
            <button className="pay-table-btn" onClick={() => setPaying(true)}><Receipt size={15} /> To‘lovni qabul qilish · {formatMoney(remainingBill)}</button>
          )}
          {isDineIn && selectedTable && selectedTable.status !== "free" && (
            <button className="request-payment-link" onClick={() => onRequestPayment(selectedTable, selectedTable.status !== "payment_requested")}>
              {selectedTable.status === "payment_requested" ? <><Check size={12} /> Hisob so‘ralgan — bekor qilish</> : "Hisob so‘ralgan deb belgilash"}
            </button>
          )}
          <div className="secure-note"><CheckCircle2 size={13} /> Demo rejim · Haqiqiy to‘lov olinmaydi</div>
        </div>
      </aside>
    </div>
    {paying && selectedTable && <PayTableModal table={selectedTable} onClose={() => setPaying(false)} onConfirm={onPayTable} />}
  </div>;
}
