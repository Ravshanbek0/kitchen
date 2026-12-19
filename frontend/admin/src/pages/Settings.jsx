import React, { useEffect, useState } from "react";
import { Save, Store, Copy, ExternalLink, Loader2 } from "lucide-react";

const CUSTOMER_APP_URL = import.meta.env.VITE_CUSTOMER_APP_URL || "http://localhost:5173";
const DEFAULT_TOGGLES = { notify: true, online: true, autoReceipt: false, demo: true };

export default function Settings({ onSave, notify, restaurant, settings }) {
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [toggles, setToggles] = useState(DEFAULT_TOGGLES);
  const [saving, setSaving] = useState(false);

  // Backend'dan kelgan sozlamalar bilan formani to'ldiramiz (birinchi yuklanganda).
  useEffect(() => {
    if (!settings) return;
    setPhone(settings.phone || "");
    setAddress(settings.address || "");
    setToggles({ ...DEFAULT_TOGGLES, ...(settings.settings || {}) });
  }, [settings]);

  const flip = (key) => setToggles((t) => ({ ...t, [key]: !t[key] }));

  const shareUrl = restaurant?.slug ? `${CUSTOMER_APP_URL}/r/${restaurant.slug}` : "";
  const qrUrl = shareUrl ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(shareUrl)}` : "";

  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl);
    notify("Havola nusxalandi");
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ phone, address, settings: toggles });
    } catch (err) {
      notify(err.message || "Saqlashda xatolik yuz berdi");
    } finally {
      setSaving(false);
    }
  };

  const rows = [
    { key: "notify", title: "Bildirishnomalar", sub: "Yangi buyurtmalar haqida ogohlantirish" },
    { key: "online", title: "Onlayn buyurtmalar", sub: "Mijoz ilovasidan buyurtma qabul qilish" },
    { key: "autoReceipt", title: "Avtomatik chek", sub: "To‘lovdan so‘ng chekni avto chop etish" },
    { key: "demo", title: "Demo rejim", sub: "Haqiqiy to‘lovlarni o‘chirib qo‘yish" },
  ];

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">TIZIM SOZLAMALARI</div>
          <h1>Sozlamalar <span className="dot">.</span></h1>
          <p>Restoran profili va tizim parametrlari.</p>
        </div>
      </div>

      {shareUrl && (
        <div className="share-card">
          <img src={qrUrl} alt="QR kod" />
          <div className="share-info">
            <b>Mijozlar uchun shaxsiy havolangiz</b>
            <p>Bu havolani ijtimoiy tarmoqlarda yoki lokalda ulashing — mijoz faqat sizning restoraningizni ko'radi, boshqa restoranlar chiqmaydi.</p>
            <div className="share-link-row">
              <code>{shareUrl}</code>
              <button onClick={copyLink}><Copy size={13}/> Nusxalash</button>
              <a href={shareUrl} target="_blank" rel="noreferrer" style={{ color: "var(--muted)", display: "flex" }}><ExternalLink size={15}/></a>
            </div>
          </div>
        </div>
      )}

      <div className="settings-grid">
        <section className="panel panel-pad">
          <div className="panel-head"><div><h3><Store size={15} style={{ verticalAlign: "-2px", marginRight: 6, color: "#d85b36" }} />Restoran ma’lumotlari</h3><p>Asosiy profil</p></div></div>
          <div className="set-field"><label>RESTORAN NOMI</label><input className="input" defaultValue={restaurant?.name || ""} disabled /></div>
          <div className="set-field"><label>HAVOLA MANZILI (slug)</label><input className="input" defaultValue={restaurant?.slug || ""} disabled /></div>
          <div className="set-field"><label>TELEFON RAQAM</label><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+998 71 200 00 00" /></div>
          <div className="set-field"><label>MANZIL</label><input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Toshkent sh., Amir Temur ko‘chasi, 15" /></div>
          <button className="btn btn-primary" style={{ width: "100%", marginTop: 6 }} onClick={save} disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : <Save size={15} />} Saqlash
          </button>
        </section>

        <section className="panel panel-pad">
          <div className="panel-head"><div><h3>Tizim parametrlari</h3><p>Yoqish / o‘chirish</p></div></div>
          {rows.map((r) => (
            <div className="set-row" key={r.key}>
              <div><b>{r.title}</b><small>{r.sub}</small></div>
              <button className={`switch ${toggles[r.key] ? "on" : ""}`} onClick={() => flip(r.key)} aria-label={r.title}><i /></button>
            </div>
          ))}
          <button className="btn btn-primary" style={{ width: "100%", marginTop: 6 }} onClick={save} disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : <Save size={15} />} Saqlash
          </button>
        </section>
      </div>
    </div>
  );
}
