import { useState } from "react";
import { ArrowLeft, LocateFixed, MapPin } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function Address() {
  const { address, setAddress, notify } = useApp();
  const [value,setValue] = useState(address);
  const navigate = useNavigate();
  const locate = () => {
    if (!navigator.geolocation) return notify("Geolocation mavjud emas");
    navigator.geolocation.getCurrentPosition(pos=>setValue(`Joylashuv: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`),()=>notify("Joylashuvga ruxsat berilmadi"));
  };
  const save = (e) => { e.preventDefault(); if(!value.trim()) return; setAddress(value); notify("Manzil saqlandi"); navigate(-1); };
  return <div className="container inner-page address-page"><Link to="/" className="back-link"><ArrowLeft size={17}/> Bosh sahifa</Link><div className="page-heading"><div><span className="eyebrow">MANZIL</span><h1>Qayerga yetkazamiz?</h1><p>Yetkazib berish uchun manzilingizni kiriting.</p></div></div><form className="address-card" onSubmit={save}><div className="address-map"><div className="map-grid"><span className="map-road road-one"/><span className="map-road road-two"/><span className="map-road road-three"/><span className="map-pin"><MapPin size={24} fill="currentColor"/></span></div></div><label className="field-label">Manzil yoki mo'ljal</label><div className="input-with-button"><MapPin size={18}/><input value={value} onChange={e=>setValue(e.target.value)} placeholder="Shahar, tuman, ko'cha..." required/><button type="button" onClick={locate}><LocateFixed size={18}/></button></div><p className="field-hint">Joylashuvingizni aniqlash yoki manzilni qo'lda kiritishingiz mumkin.</p><button className="button button-primary button-wide">Manzilni saqlash</button></form></div>;
}
