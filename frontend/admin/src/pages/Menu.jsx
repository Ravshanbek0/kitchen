import React, { useState } from "react";
import { Search, Plus, Pencil, Sparkles, ImageOff } from "lucide-react";
import { money } from "../data/mockData";

export default function Menu({ products, categories, soldByProduct, loading, onAdd, onToggle, onEdit, onBulkAdd }) {
  const [cat, setCat] = useState("Barchasi");
  const [query, setQuery] = useState("");
  const shown = products.filter((p) =>
    (cat === "Barchasi" || p.category === cat) &&
    p.name.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">MENYU BOSHQARUVI</div>
          <h1>Menyu <span className="dot">.</span></h1>
          <p>Taomlarni qo‘shing, tahrirlang va mavjudligini boshqaring.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-ghost" onClick={onBulkAdd}><Sparkles size={16} /> Ommaviy qo‘shish</button>
          <button className="btn btn-primary" onClick={onAdd}><Plus size={16} /> Mahsulot qo‘shish</button>
        </div>
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <div className="cat-filter">
            <button className={cat === "Barchasi" ? "on" : ""} onClick={() => setCat("Barchasi")}>Barchasi</button>
            {categories.map((c) => <button key={c.id} className={cat === c.name ? "on" : ""} onClick={() => setCat(c.name)}>{c.name}</button>)}
          </div>
          <div className="search-box"><Search size={16} /><input placeholder="Taom qidirish..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>MAHSULOT</th><th>KATEGORIYA</th><th>NARX</th><th>SOTILGAN</th><th>HOLATI</th><th /></tr></thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="prod-cell">
                      {p.imageUrl ? <img src={p.imageUrl} alt={p.name} loading="lazy" /> : <span className="prod-cell-noimg"><ImageOff size={14} /></span>}
                      <b>{p.name}</b>
                    </div>
                  </td>
                  <td>{p.category || "—"}</td>
                  <td><span className="price-strong">{money(p.price)}</span></td>
                  <td>{soldByProduct.get(p.id) || 0} porsiya</td>
                  <td>
                    <button className={`avail-badge ${p.is_active ? "active" : "sold"}`} onClick={() => onToggle(p)} title="Holatni almashtirish">
                      {p.is_active ? "Mavjud" : "Tugagan"}
                    </button>
                  </td>
                  <td><button className="row-btn" onClick={() => onEdit(p)}><Pencil size={13} /> Tahrir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && !shown.length && <div style={{ padding: "40px", textAlign: "center", color: "#9aa093", fontSize: 12 }}>Mahsulot topilmadi.</div>}
          {loading && <div style={{ padding: "40px", textAlign: "center", color: "#9aa093", fontSize: 12 }}>Yuklanmoqda...</div>}
        </div>
      </div>
    </div>
  );
}
