import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, MapPin, LocateFixed, Truck, Store, Banknote, ShieldCheck, MessageSquareText } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatPrice } from "../data/products";

export default function Checkout() {
  const { cart, subtotal, address, setAddress, customer, requestOtp, verifyOtp, createOrder, notify } = useApp();
  const [type, setType] = useState("delivery");
  const [note, setNote] = useState("");
  const [street, setStreet] = useState(address);
  const [building, setBuilding] = useState("");
  const [phone, setPhone] = useState(customer?.phone || "");
  const [name, setName] = useState(customer?.name || "");
  const [fee] = useState(10000);
  const navigate = useNavigate();

  const [otpStage, setOtpStage] = useState(false);
  const [devCode, setDevCode] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingDetails, setPendingDetails] = useState(null);

  const locate = () => {
    if (!navigator.geolocation) return notify("Brauzeringiz geolocation'ni qo'llab-quvvatlamaydi");
    navigator.geolocation.getCurrentPosition(
      pos => { const text = `Joylashuv: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`; setStreet(text); setAddress(text); notify("Joylashuv olindi"); },
      () => notify("Joylashuvga ruxsat berilmadi. Manzilni qo'lda kiriting.")
    );
  };

  // To'lov usuli hozircha faqat naqd pul — Click/Payme bilan haqiqiy shartnoma yo'q, shuning
  // uchun buyurtma soxta "to'lovni tasdiqlash" ekranisiz, bosilgan zahoti backend'ga yuboriladi.
  const placeOrder = async (details) => {
    setAddress(street);
    setSending(true);
    try {
      const order = await createOrder({ ...details, paymentStatus: "Naqd pul kutilmoqda" });
      notify("Buyurtma qabul qilindi!");
      navigate(`/tracking/${order.id}`);
    } catch (err) {
      notify(err.message || "Buyurtma yuborishda xatolik yuz berdi. Backend ishlayaptimi?");
      setSending(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || (type === "delivery" && !street.trim())) return notify("Majburiy maydonlarni to'ldiring");
    const details = { orderType: type, paymentMethod: "cash", address: type === "delivery" ? `${street}${building ? ", " + building : ""}` : "Restorandan olib ketish", deliveryFee: fee, customerName: name, phone: phone.trim(), note };

    if (customer?.token && customer.phone === phone.trim()) {
      await placeOrder(details);
      return;
    }

    setSending(true);
    try {
      const res = await requestOtp(phone.trim());
      setDevCode(res.devCode);
      setPendingDetails(details);
      setOtpStage(true);
      notify("Tasdiqlash kodi yuborildi");
    } catch (err) {
      notify(err.message || "Kod yuborishda xatolik");
    } finally {
      setSending(false);
    }
  };

  const confirmOtp = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await verifyOtp(phone.trim(), otpInput.trim(), name.trim());
      notify("Telefon raqam tasdiqlandi");
      setOtpStage(false);
      await placeOrder(pendingDetails);
    } catch (err) {
      notify(err.message || "Kod noto'g'ri");
      setSending(false);
    }
  };

  if (!cart.length) return <div className="container empty-state inner-page"><h2>Savat bo'sh</h2><Link to="/menu" className="button button-primary">Menyuga qaytish</Link></div>;

  if (otpStage) {
    return <div className="container inner-page checkout-page">
      <button className="back-link" onClick={() => setOtpStage(false)}><ArrowLeft size={17}/> Orqaga</button>
      <div className="page-heading"><div><span className="eyebrow">TELEFONNI TASDIQLASH</span><h1>Tasdiqlash kodi</h1><p>Restoran vaqtini va mahsulot xarajatlarini kafolatlash uchun telefon raqamingizni tasdiqlang.</p></div></div>
      <form onSubmit={confirmOtp} className="otp-card">
        <div className="otp-icon"><MessageSquareText size={22}/></div>
        <p><b>{phone}</b> raqamiga kod yuborildi.</p>
        <div className="otp-demo-code"><ShieldCheck size={15}/> Demo kod: <b>{devCode}</b> <small>(haqiqiy SMS o'rniga, faqat demo uchun)</small></div>
        <label className="field-label">4 xonali kod</label>
        <input className="text-input otp-input" value={otpInput} onChange={e => setOtpInput(e.target.value)} maxLength={4} placeholder="0000" autoFocus required/>
        <button className="button button-primary button-wide" disabled={sending}>{sending ? "Tekshirilmoqda..." : "Tasdiqlash"}</button>
      </form>
    </div>;
  }

  return <div className="container inner-page checkout-page"><Link to="/cart" className="back-link"><ArrowLeft size={17}/> Savatga qaytish</Link><div className="page-heading"><div><span className="eyebrow">OXIRGI QADAM</span><h1>Buyurtmani rasmiylashtirish</h1><p>Yetkazib berish ma'lumotlarini kiriting.</p></div></div>
    <form onSubmit={submit} className="checkout-layout"><div className="checkout-main">
      <section className="form-card"><div className="form-heading"><span>01</span><div><h3>Buyurtma turi</h3><p>Taomingizni qanday olasiz?</p></div></div><div className="choice-grid"><button type="button" className={`choice-card ${type==="delivery"?"selected":""}`} onClick={()=>setType("delivery")}><Truck/><b>Yetkazib berish</b><small>Eshigingizgacha</small></button><button type="button" className={`choice-card ${type==="pickup"?"selected":""}`} onClick={()=>setType("pickup")}><Store/><b>O'zim olib ketaman</b><small>Restorandan olib ketish</small></button></div></section>
      {type==="delivery" && <section className="form-card"><div className="form-heading"><span>02</span><div><h3>Yetkazib berish manzili</h3><p>Buyurtma qayerga yetkazilsin?</p></div></div><label className="field-label">Manzil</label><div className="input-with-button"><MapPin size={18}/><input value={street} onChange={e=>setStreet(e.target.value)} placeholder="Ko'cha, tuman, mo'ljal" required/><button type="button" onClick={locate} title="Joylashuvni aniqlash"><LocateFixed size={18}/></button></div><label className="field-label">Uy / bino / xonadon</label><input className="text-input" value={building} onChange={e=>setBuilding(e.target.value)} placeholder="Masalan: 12-uy, 4-xonadon"/><div className="map-preview"><div className="map-grid"><span className="map-road road-one"/><span className="map-road road-two"/><span className="map-road road-three"/><span className="map-pin"><MapPin size={22} fill="currentColor"/></span><span className="map-label">Tanlangan manzil</span></div><small>Manzil xarita ko'rinishi — demo</small></div><div className="distance-info"><span>Taxminiy masofa</span><b>3.5 km</b><span>Yetkazib berish</span><b>{formatPrice(fee)}</b></div></section>}
      <section className="form-card"><div className="form-heading"><span>0{type==="delivery"?3:2}</span><div><h3>Aloqa ma'lumotlari</h3><p>Kuryer siz bilan bog'lanishi uchun.</p></div></div><div className="form-two"><div><label className="field-label">Ismingiz</label><input className="text-input" value={name} onChange={e=>setName(e.target.value)} placeholder="Ism familiya" required/></div><div><label className="field-label">Telefon raqam</label><input className="text-input" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+998 90 123 45 67" required/></div></div>{customer?.token && customer.phone === phone.trim() && <div className="otp-verified-badge"><ShieldCheck size={14}/> Bu raqam tasdiqlangan</div>}<label className="field-label">Buyurtma uchun izoh (ixtiyoriy)</label><textarea className="text-input textarea" value={note} onChange={e=>setNote(e.target.value)} placeholder="Kuryer uchun qo'shimcha ma'lumot..."/></section>
      <section className="form-card"><div className="form-heading"><span>0{type==="delivery"?4:3}</span><div><h3>To'lov usuli</h3><p>Buyurtmani qanday to'laysiz?</p></div></div><div className="payment-option selected"><Banknote/><span><b>Naqd pul</b><small>Buyurtmani qabul qilganda kuryerga/afitsantga naqd to'laysiz</small></span></div></section>
    </div><aside className="summary-card checkout-summary"><h3>Buyurtmangiz</h3>{cart.map(i=><div className="mini-order-item" key={i.id}><img src={i.imageUrl} alt=""/><span><b>{i.name}</b><small>{i.quantity} × {formatPrice(i.price)}</small></span><strong>{formatPrice(i.price*i.quantity)}</strong></div>)}<div className="summary-row"><span>Mahsulotlar</span><b>{formatPrice(subtotal)}</b></div><div className="summary-row"><span>Yetkazib berish</span><b>{type==="delivery"?formatPrice(fee):"Bepul"}</b></div><div className="summary-total"><span>Jami</span><strong>{formatPrice(subtotal+(type==="delivery"?fee:0))}</strong></div><button className="button button-primary button-wide" type="submit" disabled={sending}>{sending ? "Yuborilmoqda..." : <>Buyurtma berish <ArrowRight size={18}/></>}</button><p className="summary-note">Buyurtma berish orqali xizmat shartlariga rozilik bildirasiz.</p></aside></form>
  </div>;
}
