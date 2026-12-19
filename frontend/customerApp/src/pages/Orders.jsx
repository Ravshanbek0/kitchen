import { Link } from "react-router-dom";
import { ArrowRight, ClipboardList, Clock3 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatPrice } from "../data/products";
import { STATUS_LABEL } from "../data/orderStatus";

export default function Orders() {
  const { orders } = useApp();
  return <div className="container inner-page"><div className="page-heading"><div><span className="eyebrow">BUYURTMA TARIXI</span><h1>Buyurtmalarim</h1><p>Barcha buyurtmalaringiz bir joyda.</p></div></div>
    {orders.length ? <div className="orders-list">{orders.map(o=><article className="order-card" key={o.id}><div className="order-card-top"><div><span className="eyebrow">BUYURTMA</span><h3>#{o.id}</h3></div><span className="status-pill">{STATUS_LABEL[o.status] || o.status}</span></div><div className="order-card-products">{o.items.map(i=><span key={i.id}>{i.name} × {i.quantity}</span>)}</div><div className="order-card-bottom"><span><Clock3 size={15}/>{new Date(o.createdAt).toLocaleDateString("uz-UZ")}</span><b>{formatPrice(o.total)}</b><Link to={`/tracking/${o.id}`} className="text-link">Kuzatish <ArrowRight size={15}/></Link></div></article>)}</div> : <div className="empty-state"><span><ClipboardList size={34}/></span><h2>Hozircha buyurtmalar yo'q</h2><p>Birinchi buyurtmangizni berib ko'ring.</p><Link to="/menu" className="button button-primary">Menyuni ko'rish <ArrowRight size={17}/></Link></div>}
  </div>;
}
