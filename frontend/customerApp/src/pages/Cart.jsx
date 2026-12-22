import { Link } from "react-router-dom";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatPrice } from "../data/products";
import FoodImage from "../components/FoodImage";

export default function Cart() {
  const { cart, subtotal, changeQuantity, removeFromCart } = useApp();
  if (!cart.length) return <div className="container inner-page empty-state cart-empty"><span><ShoppingBag size={34}/></span><h1>Savatingiz hozircha bo'sh</h1><p>Menyudan o'zingizga yoqqan taomlarni tanlang.</p><Link to="/menu" className="button button-primary">Menyuni ko'rish <ArrowRight size={18}/></Link></div>;
  return <div className="container inner-page"><div className="page-heading"><div><span className="eyebrow">BUYURTMANGIZ</span><h1>Savat</h1><p>{cart.reduce((s,i)=>s+i.quantity,0)} ta mahsulot tanlandi</p></div><Link to="/menu" className="text-link">Yana taom qo'shish <ArrowRight size={16}/></Link></div>
    <div className="cart-layout"><div className="cart-list">{cart.map(item=><article className="cart-item" key={item.id}><FoodImage src={item.imageUrl} alt={item.name} size={20}/><div className="cart-item-info"><Link to={`/product/${item.id}`}><b>{item.name}</b></Link><small>{item.weight}</small><strong>{formatPrice(item.price)}</strong></div><div className="cart-item-actions"><div className="quantity-control"><button onClick={()=>changeQuantity(item.id,-1)}><Minus size={14}/></button><b>{item.quantity}</b><button onClick={()=>changeQuantity(item.id,1)}><Plus size={14}/></button></div><button className="remove-button" onClick={()=>removeFromCart(item.id)}><Trash2 size={15}/> O'chirish</button></div></article>)}</div>
    <aside className="summary-card"><h3>Buyurtma xulosasi</h3><div className="summary-row"><span>Mahsulotlar</span><b>{formatPrice(subtotal)}</b></div><div className="summary-row"><span>Yetkazib berish</span><span className="muted">Keyingi bosqichda</span></div><div className="summary-total"><span>Jami</span><strong>{formatPrice(subtotal)}</strong></div><Link to="/checkout" className="button button-primary button-wide">Rasmiylashtirish <ArrowRight size={18}/></Link><p className="summary-note">Yetkazib berish narxi manzilingizga qarab hisoblanadi.</p></aside></div>
  </div>;
}
