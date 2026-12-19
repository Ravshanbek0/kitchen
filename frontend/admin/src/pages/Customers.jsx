import React, { useState } from "react";
import { Search, Users, ArrowUpRight } from "lucide-react";
import { money } from "../data/mockData";

const tierCls = { VIP: "vip", Doimiy: "doimiy", Oddiy: "oddiy" };

export default function Customers({ customers, onView }) {
  const [query, setQuery] = useState("");
  const shown = customers.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">MIJOZLAR BAZASI</div>
          <h1>Mijozlar <span className="dot">.</span></h1>
          <p>Doimiy mijozlar va ularning faolligi.</p>
        </div>
        <div className="chip-date"><Users size={15} /> {customers.length} ta mijoz</div>
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <span className="table-count">Eng faol mijozlar</span>
          <div className="search-box"><Search size={16} /><input placeholder="Mijoz yoki telefon..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>MIJOZ</th><th>TELEFON</th><th>BUYURTMALAR</th><th>SARFLAGAN</th><th>OXIRGI</th><th>DARAJA</th><th /></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.phone}>
                  <td><b>{c.name}</b></td>
                  <td>{c.phone}</td>
                  <td>{c.orders} ta</td>
                  <td><b>{money(c.spent)}</b></td>
                  <td>{c.last}</td>
                  <td><span className={`tier-badge ${tierCls[c.tier]}`}>{c.tier}</span></td>
                  <td><button className="row-btn" onClick={() => onView(c)}>Profil <ArrowUpRight size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
