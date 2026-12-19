import React, { useState } from "react";
import { Armchair, Users, Plus, Receipt, Bell, BellOff } from "lucide-react";
import { formatMoney } from "../data/mockData";
import { PayTableModal } from "../components/Modal";

const STATUS_LABEL = { free: "Bo'sh", occupied: "Band", payment_requested: "Hisob so'ralgan" };

export default function TablesPage({ tables, onPay, onRequestPayment, onGoToPos }) {
  const [paying, setPaying] = useState(null);
  const zones = Array.from(new Set(tables.map((t) => t.zone || "Zal")));

  return <div className="workspace">
    <div className="page-heading"><div><div className="eyebrow">ZAL · STOLLAR</div><h1>Stollar <span className="heading-dot">.</span></h1><p>Stol holatini kuzating, buyurtma qo‘shing va to‘lovni shu yerdan qabul qiling.</p></div></div>
    {zones.map((zone) => (
      <div key={zone} style={{ marginBottom: 28 }}>
        <div className="section-mini-title" style={{ marginBottom: 12 }}>{zone.toUpperCase()}</div>
        <div className="tables-grid">
          {tables.filter((t) => (t.zone || "Zal") === zone).map((t) => (
            <div className={`table-card ${t.status}`} key={t.id}>
              <div className="table-card-top"><Armchair size={20} /><span className={`table-status-pill ${t.status}`}>{STATUS_LABEL[t.status] || t.status}</span></div>
              <b className="table-number">Stol {t.number}</b>
              <div className="table-capacity"><Users size={13} /> {t.capacity} kishilik</div>
              {t.status !== "free" ? (
                <>
                  <div className="table-total">{formatMoney(Math.max(0, (t.openTotal || 0) - (t.openPaid || 0)))}</div>
                  <div className="table-actions">
                    <button className="outline-btn" onClick={() => onGoToPos(t)}><Plus size={14} /> Qo‘shish</button>
                    <button className="primary-btn" onClick={() => setPaying(t)}><Receipt size={14} /> To‘lov</button>
                  </div>
                  <button className="table-request-btn" onClick={() => onRequestPayment(t, t.status !== "payment_requested")}>
                    {t.status === "payment_requested" ? <><BellOff size={13} /> Hisob so‘rovini bekor qilish</> : <><Bell size={13} /> Hisob so‘ralgan deb belgilash</>}
                  </button>
                </>
              ) : (
                <button className="outline-btn table-free-btn" onClick={() => onGoToPos(t)}><Plus size={14} /> Buyurtma ochish</button>
              )}
            </div>
          ))}
        </div>
      </div>
    ))}
    {paying && <PayTableModal table={paying} onClose={() => setPaying(null)} onConfirm={onPay} />}
  </div>;
}
