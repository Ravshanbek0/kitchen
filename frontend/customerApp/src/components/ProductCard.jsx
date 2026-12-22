import { Link } from "react-router-dom";
import { Plus, Clock } from "lucide-react";
import { formatPrice } from "../data/products";
import { useApp } from "../context/AppContext";
import FoodImage from "./FoodImage";
import { iconOf, hueOf } from "../data/categoryIcon";

export default function ProductCard({ product }) {
  const { addToCart } = useApp();
  const Icon = iconOf(product.category || product.name || "");
  return <article className={`product-card${product.imageUrl ? "" : " no-photo"}`}>
    <Link to={`/product/${product.id}`} className="product-image-wrap" style={{ "--h": hueOf(product.category || product.name || "") }}>
      {product.imageUrl ? <FoodImage src={product.imageUrl} alt={product.name} size={26}/> : <span className="no-photo-art"><Icon size={30} strokeWidth={1.6}/></span>}
      {product.oldPrice && <span className="discount-tag">-{Math.round((1 - product.price / product.oldPrice) * 100)}%</span>}
    </Link>
    <div className="product-info">
      {(product.weight || product.time) && <div className="product-meta"><span>{product.weight}</span>{product.time && <span><Clock size={12}/>{/^\d+$/.test(String(product.time)) ? `${product.time} daq` : product.time}</span>}</div>}
      <Link to={`/product/${product.id}`} className="product-name">{product.name}</Link>
      <div className="product-bottom"><strong>{formatPrice(product.price)}</strong><button className="add-button" onClick={() => addToCart(product)} aria-label="Savatga qo'shish"><Plus size={19}/></button></div>
    </div>
  </article>;
}
