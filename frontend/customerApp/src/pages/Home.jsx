import { useMemo } from "react";
import { ArrowRight, ArrowUpRight, Plus, Sparkles, Truck, ChefHat, ShieldCheck, Megaphone, Search } from "lucide-react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import SectionTitle from "../components/SectionTitle";
import FoodImage from "../components/FoodImage";
import { iconOf, hueOf } from "../data/categoryIcon";
import { useRestaurant } from "../context/RestaurantContext";
import { useApp } from "../context/AppContext";
import { formatPrice } from "../data/products";

const BENEFITS = [
  { Icon: Truck, label: "Tez yetkazish" },
  { Icon: ChefHat, label: "O'z oshxonasi" },
  { Icon: ShieldCheck, label: "Sifat kafolati" },
];

export default function Home() {
  const { menu, categories, banners, restaurant } = useRestaurant();
  const { addToCart } = useApp();
  const popular = menu.filter((p) => p.popular).slice(0, 4);
  // Restoran hech narsani "ommabop" deb belgilamagan bo'lsa ham sahifa bo'sh qolmasin
  const showcase = popular.length ? popular : menu.filter((p) => p.imageUrl).slice(0, 4);
  // Rasmi bo'lgan taomni afzal ko'ramiz — aks holda bosh sahifa bezagi o'rniga
  // bo'sh "rasm yo'q" ko'rinishi chiqib qolishi mumkin (restoran hali rasm
  // qo'ymagan taomni "popular" qilib belgilagan bo'lsa ham).
  const featured = popular.find((p) => p.imageUrl) || popular[0] || menu.find((p) => p.imageUrl) || menu[0];

  // Har bir kategoriya uchun generik ikonka o'rniga shu kategoriyadagi haqiqiy taom
  // rasmi ko'rsatiladi — iloji boricha "popular" belgilangan taom tanlanadi.
  const categoryThumb = useMemo(() => {
    const map = new Map();
    menu.forEach((p) => {
      if (!p.category || !p.imageUrl) return;
      const current = map.get(p.category);
      if (!current || (p.popular && !current.popular)) map.set(p.category, p);
    });
    return map;
  }, [menu]);

  return <div className="page food-home">
    <section className="food-hero container">
      <div className="fh-copy">
        <span className="eyebrow"><span className="eyebrow-dot"/>{restaurant?.name || "Onlayn buyurtma"}</span>
        <h1 className="food-hero-title">Bugun nima <em>yeymiz?</em></h1>
        <p className="fh-lead">Issiq taomlar, tez yetkazib berish — bir necha bosishda.</p>
        <Link to="/menu" className="home-search"><Search size={18}/><span>Taom yoki ichimlik qidirish…</span><kbd>Menyu</kbd></Link>
      </div>
      <div className="food-hero-visual">
        <div className="food-hero-image">
          <FoodImage src={featured?.imageUrl} alt={featured?.name} size={40}/>
          <span className="food-hero-shade"/>
        </div>
        {featured && <div className="food-hero-card">
          <span className="food-hero-card-badge"><Sparkles size={13}/> Bugungi tanlov</span>
          <div className="food-hero-card-row">
            <div className="food-hero-card-info"><b>{featured.name}</b><small>{formatPrice(featured.price)}</small></div>
            <button className="add-button" onClick={() => addToCart(featured)} aria-label="Savatga qo'shish"><Plus size={20}/></button>
          </div>
        </div>}
      </div>
      <div className="benefits-strip">
        {BENEFITS.map(({ Icon, label }) => <div className="benefit-chip" key={label}><span><Icon size={16}/></span><b>{label}</b></div>)}
      </div>
    </section>

    {banners.length > 0 && <section className="container promo-strip-wrap">
      <div className="promo-strip">{banners.map((b) => <div className="promo-banner-card" key={b.id}>
        {b.badge && <span className="promo-banner-badge"><Megaphone size={12}/>{b.badge}</span>}
        <b>{b.title}</b>
        {b.subtitle && <small>{b.subtitle}</small>}
      </div>)}</div>
    </section>}

    {categories.length > 0 && <section className="container section-block food-categories">
      <SectionTitle eyebrow="NIMANI XOHLAYSIZ?" title="Kategoriyalar" action={<Link to="/menu" className="text-link">Barchasi <ArrowUpRight size={16}/></Link>}/>
      <div className="category-grid">
        {categories.map((c) => {
          const thumb = categoryThumb.get(c);
          return <Link to={`/menu?category=${encodeURIComponent(c)}`} className="category-tile" key={c}>
            <span className="category-thumb">{thumb ? <FoodImage src={thumb.imageUrl} size={20}/> : (() => { const I = iconOf(c); return <i className="cat-letter" style={{ "--h": hueOf(c) }}><I size={34} strokeWidth={1.7}/></i>; })()}</span>
            <b>{c}</b>
          </Link>;
        })}
      </div>
    </section>}

    {showcase.length > 0 && <section className="container section-block"><SectionTitle eyebrow={popular.length ? "KO'P TANLANADI" : "MENYUDAN"} title={popular.length ? "Mijozlar sevimlilari" : "Tanlab ko'ring"} action={<Link to="/menu" className="text-link">Menyuga o'tish <ArrowRight size={16}/></Link>}/><div className="product-grid">{showcase.map(p => <ProductCard key={p.id} product={p}/>)}</div></section>}
  </div>;
}
