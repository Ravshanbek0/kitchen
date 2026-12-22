import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X, Utensils, Sparkles } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useRestaurant } from "../context/RestaurantContext";

export default function Menu() {
  const { menu, categories } = useRestaurant();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState(params.get("category") || "all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("popular");
  const filtered = useMemo(() => {
    let list = menu.filter(p => (category === "all" || p.category === category) && p.name.toLowerCase().includes(query.toLowerCase()));
    if (sort === "cheap") list = [...list].sort((a,b) => a.price-b.price);
    if (sort === "expensive") list = [...list].sort((a,b) => b.price-a.price);
    if (sort === "popular") list = [...list].sort((a,b) => Number(b.popular)-Number(a.popular) || Number(!!b.imageUrl)-Number(!!a.imageUrl));
    return list;
  }, [menu, category, query, sort]);
  const selectCategory = (id) => { setCategory(id); setParams(id === "all" ? {} : { category: id }); };
  return <div className="page container inner-page">
    <div className="page-heading"><div><span className="eyebrow">BIZNING TAOMLAR</span><h1>Ta'mlar olami</h1><p>Har kuni yangi masalliqlardan, mehr bilan tayyorlanadi.</p></div><div className="menu-count">{menu.length} ta taom</div></div>
    <div className="menu-toolbar"><div className="search-box"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Taom nomini qidiring..."/>{query && <button onClick={()=>setQuery("")}><X size={16}/></button>}</div><label className="sort-select"><SlidersHorizontal size={17}/><select value={sort} onChange={e=>setSort(e.target.value)}><option value="popular">Ommabop</option><option value="cheap">Avval arzonlari</option><option value="expensive">Avval qimmatlari</option></select></label></div>
    <div className="menu-categories">
      <button className={category==="all"?"active":""} onClick={()=>selectCategory("all")}><Sparkles size={16} strokeWidth={1.9}/>Barchasi</button>
      {categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>selectCategory(c)}><Utensils size={16} strokeWidth={1.9}/>{c}</button>)}
    </div>
    <div className="product-grid menu-products">{filtered.map(p=><ProductCard key={p.id} product={p}/>)}</div>
    {filtered.length===0 && <div className="empty-state"><Search size={28}/><h3>Hech narsa topilmadi</h3><p>Boshqa nom bilan qidirib ko'ring.</p><button className="button button-primary" onClick={()=>{setQuery("");selectCategory("all")}}>Filtrlarni tozalash</button></div>}
  </div>;
}
