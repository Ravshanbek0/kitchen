import { Link } from "react-router-dom";
import { Plus, Star, Clock } from "lucide-react";
import { formatPrice } from "../data/products";
import { useApp } from "../context/AppContext";

export default function ProductCard({ product }) {
  const { addToCart } = useApp();
  return <article className="product-card">
    <Link to={`/product/${product.id}`} className="product-image-wrap">
      <img src={product.imageUrl} alt={product.name} loading="lazy"/>
      {product.oldPrice && <span className="discount-tag">-{Math.round((1 - product.price / product.oldPrice) * 100)}%</span>}
      <span className="product-rating"><Star size={12} fill="currentColor"/>{product.rating}</span>
    </Link>
    <div className="product-info">
      <div className="product-meta"><span>{product.weight}</span><span><Clock size={12}/>{product.time}</span></div>
      <Link to={`/product/${product.id}`} className="product-name">{product.name}</Link>
      <div className="product-bottom"><strong>{formatPrice(product.price)}</strong><button className="add-button" onClick={() => addToCart(product)} aria-label="Savatga qo'shish"><Plus size={19}/></button></div>
    </div>
  </article>;
}
