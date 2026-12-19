import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Clock3, Minus, Plus, Star, ShoppingBag, ChefHat } from "lucide-react";
import { formatPrice } from "../data/products";
import { useApp } from "../context/AppContext";
import { useRestaurant } from "../context/RestaurantContext";

export default function ProductDetails() {
  const { id } = useParams();
  const { menu } = useRestaurant();
  const product = menu.find(p => p.id === Number(id));
  const [qty, setQty] = useState(1);
  const { addToCart } = useApp();
  const navigate = useNavigate();
  if (!product) return <div className="container empty-state"><h2>Taom topilmadi</h2><Link to="/menu" className="button button-primary">Menyuga qaytish</Link></div>;
  return <div className="container inner-page">
    <Link to="/menu" className="back-link"><ArrowLeft size={17}/> Menyuga qaytish</Link>
    <div className="detail-layout"><div className="detail-image"><img src={product.imageUrl} alt={product.name}/><span className="detail-image-label">TANLOV</span></div><div className="detail-copy"><span className="eyebrow">YANGI TAYYORLANADI</span><h1>{product.name}</h1><div className="detail-rating"><Star size={16} fill="currentColor"/>{product.rating} <span>•</span> <Clock3 size={15}/>{product.time}</div><p>{product.description}</p><div className="detail-specs"><div><small>Porsiya</small><b>{product.weight}</b></div><div><small>Tayyorlanish vaqti</small><b>{product.time}</b></div></div><div className="detail-buy"><strong>{formatPrice(product.price)}</strong><div className="quantity-control"><button onClick={()=>setQty(Math.max(1,qty-1))}><Minus size={16}/></button><b>{qty}</b><button onClick={()=>setQty(qty+1)}><Plus size={16}/></button></div></div><button className="button button-primary button-wide" onClick={()=>{addToCart(product,qty);navigate("/cart")}}><ShoppingBag size={18}/> Savatga qo'shish</button><div className="detail-footnote"><ChefHat size={15}/> Taom buyurtma berilgandan so'ng tayyorlanadi.</div></div></div>
  </div>;
}
