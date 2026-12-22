import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Clock3, Minus, Plus, ShoppingBag, ChefHat } from "lucide-react";
import { formatPrice } from "../data/products";
import { useApp } from "../context/AppContext";
import { useRestaurant } from "../context/RestaurantContext";
import FoodImage from "../components/FoodImage";

export default function ProductDetails() {
  const { id } = useParams();
  const { menu } = useRestaurant();
  const product = menu.find(p => p.id === Number(id));
  const [qty, setQty] = useState(1);
  const { addToCart } = useApp();
  const navigate = useNavigate();
  const time = product && (/^\d+$/.test(String(product.time || "")) ? `${product.time} daq` : product?.time);
  if (!product) return <div className="container empty-state"><h2>Taom topilmadi</h2><Link to="/menu" className="button button-primary">Menyuga qaytish</Link></div>;
  return <div className="container inner-page">
    <Link to="/menu" className="back-link"><ArrowLeft size={17}/> Menyuga qaytish</Link>
    <div className="detail-layout"><div className="detail-image"><FoodImage src={product.imageUrl} alt={product.name} size={48}/><span className="detail-image-label">TANLOV</span></div><div className="detail-copy"><span className="eyebrow">YANGI TAYYORLANADI</span><h1>{product.name}</h1>{time && <div className="detail-rating"><Clock3 size={15}/>{time}</div>}{product.description && <p>{product.description}</p>}{(product.weight || time) && <div className="detail-specs">{product.weight && <div><small>Porsiya</small><b>{product.weight}</b></div>}{time && <div><small>Tayyorlanish vaqti</small><b>{time}</b></div>}</div>}<div className="detail-buy"><strong>{formatPrice(product.price)}</strong><div className="quantity-control"><button onClick={()=>setQty(Math.max(1,qty-1))}><Minus size={16}/></button><b>{qty}</b><button onClick={()=>setQty(qty+1)}><Plus size={16}/></button></div></div><button className="button button-primary button-wide" onClick={()=>{addToCart(product,qty);navigate("/cart")}}><ShoppingBag size={18}/> Savatga qo'shish</button><div className="detail-footnote"><ChefHat size={15}/> Taom buyurtma berilgandan so'ng tayyorlanadi.</div></div></div>
  </div>;
}
