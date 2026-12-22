import { Link } from "react-router-dom";
import { UserRound, MapPin, ClipboardList, ShieldCheck, ChevronRight, CircleHelp, PhoneOff } from "lucide-react";
import { useApp } from "../context/AppContext";

export default function Profile() {
  const { customer, address, logoutCustomer, notify } = useApp();
  return <div className="container inner-page"><div className="page-heading"><div><span className="eyebrow">SHAXSIY KABINET</span><h1>Mening profilim</h1><p>Shaxsiy ma'lumotlaringizni boshqaring.</p></div></div>
    <div className="profile-layout"><section className="profile-card"><div className="profile-avatar"><UserRound size={30}/></div><h2>{customer?.name || "Mehmon"}</h2><p>{customer?.phone || "Telefon raqam hali tasdiqlanmagan"}</p>
      {customer?.token ? <div className="otp-verified-badge" style={{ margin: "14px auto 0" }}><ShieldCheck size={14}/> Raqam tasdiqlangan</div> : <p className="field-hint">Birinchi buyurtma berishda telefon raqamingiz SMS-kod orqali tasdiqlanadi.</p>}
    </section>
    <div className="profile-links"><Link to="/orders"><span><ClipboardList/></span><div><b>Buyurtmalarim</b><small>Buyurtma tarixi va holati</small></div><ChevronRight/></Link><Link to="/address"><span><MapPin/></span><div><b>Yetkazib berish manzili</b><small>{address}</small></div><ChevronRight/></Link>{customer?.token && <button onClick={()=>{logoutCustomer();notify("Tasdiqlangan raqamdan chiqildi")}}><span><PhoneOff/></span><div><b>Raqamni unutish</b><small>Keyingi safar qayta tasdiqlash kerak bo'ladi</small></div><ChevronRight/></button>}<a href="tel:+998712000000"><span><CircleHelp/></span><div><b>Yordam markazi</b><small>+998 71 200 00 00 — har kuni 09:00–22:00</small></div><ChevronRight/></a></div></div>
  </div>;
}
