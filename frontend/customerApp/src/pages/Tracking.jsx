import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock3, MapPin, Phone, Bike, ChefHat, PackageCheck } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatPrice } from "../data/products";
import { STATUS_LABEL, STATUS_STAGES } from "../data/orderStatus";

export default function Tracking() {
  const { id } = useParams();
  const { orders, refreshOrder } = useApp();
  useEffect(() => { if (id) refreshOrder(id); }, [id]);
  const order = orders.find(o => o.id === id) || orders[0];
  if (!order) return <div className="container empty-state inner-page"><h2>Buyurtma topilmadi</h2><Link to="/menu" className="button button-primary">Menyuga o'tish</Link></div>;
  const cancelled = order.status === "cancelled";
  const current = cancelled ? -1 : Math.max(0, STATUS_STAGES.indexOf(order.status));
  return <div className="container inner-page"><Link to="/orders" className="back-link"><ArrowLeft size={17}/> Buyurtmalarim</Link><div className="tracking-heading"><div><span className="eyebrow">BUYURTMA HOLATI</span><h1>Buyurtma #{order.id}</h1><p>Buyurtmangiz jarayonini shu yerda kuzatishingiz mumkin.</p></div><span className="status-pill">{STATUS_LABEL[order.status] || order.status}</span></div>
    <div className="tracking-layout"><div className="tracking-main"><div className="tracking-map"><div className="map-grid"><span className="map-road road-one"/><span className="map-road road-two"/><span className="map-road road-three"/><span className="map-route"/><span className="map-marker restaurant-marker"><ChefHat size={17}/></span><span className="map-marker customer-marker"><MapPin size={17}/></span><span className="map-marker courier-marker"><Bike size={17}/></span></div><div className="map-legend"><span><i/> Restoran</span><span><i/> Sizning manzilingiz</span><span><i/> Kuryer{order.courierName ? ` — ${order.courierName}` : ""}</span></div></div>
      <div className="timeline-card"><div className="timeline-head"><div><h3>Buyurtma jarayoni</h3><p>{order.courierName ? `Kuryer: ${order.courierName}` : "Kuryer biriktirilishi kutilmoqda"}</p></div><span className="eta"><Clock3 size={16}/> 30–40 daq.</span></div><div className="timeline">{STATUS_STAGES.map((key,i)=><div className={`timeline-step ${i<current?"done":i===current?"current":""}`} key={key}><span className="timeline-dot">{i<current?<Check size={14}/>:i+1}</span><div><b>{STATUS_LABEL[key]}</b>{i===current&&<small>Hozirgi holat</small>}</div></div>)}</div>{cancelled && <p className="summary-note" style={{color:"var(--terra)",marginTop:12}}>Bu buyurtma bekor qilingan.</p>}</div>
    </div><aside className="summary-card tracking-summary"><div className="tracking-success-icon"><PackageCheck/></div><h3>Buyurtma ma'lumotlari</h3><div className="summary-row"><span>Buyurtma raqami</span><b>{order.id}</b></div><div className="summary-row"><span>Qabul qilingan vaqt</span><b>{new Date(order.createdAt).toLocaleTimeString("uz-UZ",{hour:"2-digit",minute:"2-digit"})}</b></div><div className="summary-row"><span>Buyurtma turi</span><b>{order.orderType==="pickup"?"Olib ketish":"Yetkazib berish"}</b></div><div className="summary-row"><span>To'lov</span><b>{order.paymentMethod?.toUpperCase()}</b></div>{order.courierName && <div className="summary-row"><span>Kuryer</span><b>{order.courierName}</b></div>}<div className="summary-row"><span>Manzil</span><b className="address-value">{order.address || "—"}</b></div><div className="summary-total"><span>Jami</span><strong>{formatPrice(order.total)}</strong></div><button className="button button-outline button-wide" onClick={()=>window.print()}><PackageCheck size={17}/> Buyurtma ma'lumotlarini chop etish</button><p className="summary-note">Holat har 4 soniyada avtomatik yangilanadi.</p></aside></div>
  </div>;
}
