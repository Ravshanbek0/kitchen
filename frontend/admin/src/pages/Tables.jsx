import React, { useState } from "react";
import { Armchair, Plus, X, Hash, MapPin, Users, Trash2, Layers } from "lucide-react";

const emptyForm = { number: "", zone: "", capacity: 4 };
const emptyBulkForm = { count: 10, startNumber: "", zone: "", capacity: 4 };

const OCCUPANCY_META = {
  free: { label: "Bo'sh", cls: "online" },
  occupied: { label: "Band", cls: "busy" },
  payment_requested: { label: "Hisob so'ralgan", cls: "alert" },
};

function formatMoney(value) {
  return `${new Intl.NumberFormat("uz-UZ").format(value || 0)} so'm`;
}

function TableModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState(initial || emptyForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const valid = String(form.number).trim().length > 0 && Number(form.capacity) > 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave({ ...form, capacity: Number(form.capacity) });
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="eyebrow">ZAL STOLLARI</div><h2>{initial ? "Stolni tahrirlash" : "Yangi stol qo'shish"}</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label><Hash size={13}/> STOL RAQAMI</label><input className="input" placeholder="Masalan: 15" value={form.number} onChange={(e) => set("number", e.target.value)} autoFocus/></div>
          <div className="set-field"><label><MapPin size={13}/> ZONA (ixtiyoriy)</label><input className="input" placeholder="Masalan: Asosiy zal, VIP xona" value={form.zone} onChange={(e) => set("zone", e.target.value)} /></div>
          <div className="set-field"><label><Users size={13}/> SIG'IMI (kishi)</label><input className="input" type="number" min="1" placeholder="4" value={form.capacity} onChange={(e) => set("capacity", e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Saqlash"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function naturalCompare(a, b) {
  const an = Number(a), bn = Number(b);
  if (!Number.isNaN(an) && !Number.isNaN(bn)) return an - bn;
  return String(a).localeCompare(String(b));
}

export default function Tables({ tables, onAdd, onBulkAdd, onUpdate, onDelete, loading }) {
  const [modal, setModal] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const sorted = [...tables].sort((a, b) => {
    const zoneCmp = (a.zone || "").localeCompare(b.zone || "");
    return zoneCmp !== 0 ? zoneCmp : naturalCompare(a.number, b.number);
  });

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">ZAL TUZILMASI</div>
          <h1>Stollar <span className="dot">.</span></h1>
          <p>Restoranning jismoniy stollari — afitsantlar shu stollarga buyurtma ochadi, kassa shu yerdan hisobini yopadi.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="chip-date"><Armchair size={15} /> {tables.length} ta stol</div>
          <button className="btn btn-ghost" onClick={() => setBulkOpen(true)}><Layers size={16}/> Ommaviy qo'shish</button>
          <button className="btn btn-primary" onClick={() => setModal({ mode: "add" })}><Plus size={16}/> Stol qo'shish</button>
        </div>
      </div>

      {loading ? <div className="empty-state">Yuklanmoqda...</div> : !tables.length ? (
        <div className="empty-state">
          <Armchair size={28}/>
          <b>Hali stol yo'q</b>
          <p>Zalingizdagi stollarni shu yerda ro'yxatga oling — afitsantlar ularga buyurtma ocha boshlaydi.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button className="btn btn-ghost" onClick={() => setBulkOpen(true)}><Layers size={16}/> Ommaviy qo'shish</button>
            <button className="btn btn-primary" onClick={() => setModal({ mode: "add" })}><Plus size={16}/> Stol qo'shish</button>
          </div>
        </div>
      ) : (
        <div className="table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>STOL</th><th>ZONA</th><th>SIG'IMI</th><th>BAND HOLATI</th><th>HOLATI</th><th /></tr></thead>
              <tbody>
                {sorted.map((t) => {
                  const occ = OCCUPANCY_META[t.status] || OCCUPANCY_META.free;
                  return (
                  <tr key={t.id}>
                    <td>
                      <div className="prod-cell">
                        <span className="prod-cell-noimg"><Armchair size={14} /></span>
                        <b>Stol {t.number}</b>
                      </div>
                    </td>
                    <td>{t.zone || "—"}</td>
                    <td><Users size={12} style={{ verticalAlign: "-2px" }} /> {t.capacity} kishilik</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <span className={`c-status ${occ.cls}`}><span className="status-dot" />{occ.label}</span>
                        {t.hasReady && <small style={{ color: "#688052", fontWeight: 800 }}>Ovqat tayyor</small>}
                        {t.status !== "free" && <small style={{ color: "#D85B36", fontWeight: 700 }}>{formatMoney(t.openTotal)}</small>}
                      </div>
                    </td>
                    <td>
                      <span className={`c-status ${t.isActive ?? true ? "online" : "offline"}`}><span className="status-dot" />{(t.isActive ?? true) ? "Faol" : "O'chirilgan"}</span>
                    </td>
                    <td style={{ display: "flex", gap: 8 }}>
                      <button className="row-btn" onClick={() => setModal({ mode: "edit", table: t })}>Tahrirlash</button>
                      <button className="courier-toggle" onClick={() => onDelete(t)}><Trash2 size={14}/> O'chirish</button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <TableModal
          initial={modal.table}
          onClose={() => setModal(null)}
          onSave={(data) => (modal.table ? onUpdate(modal.table.id, data) : onAdd(data))}
        />
      )}

      {bulkOpen && (
        <BulkTablesModal onClose={() => setBulkOpen(false)} onSave={onBulkAdd} />
      )}
    </div>
  );
}

function BulkTablesModal({ onClose, onSave }) {
  const [form, setForm] = useState(emptyBulkForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const count = Number(form.count);
  const valid = count > 0 && count <= 200;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave({
        count,
        startNumber: form.startNumber ? Number(form.startNumber) : undefined,
        zone: form.zone,
        capacity: Number(form.capacity) || 4,
      });
      onClose();
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-head">
          <div><div className="eyebrow">ZAL STOLLARI</div><h2>Ommaviy stol qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field">
            <label><Layers size={13}/> NECHTA STOL</label>
            <input className="input" type="number" min="1" max="200" placeholder="Masalan: 20" value={form.count} onChange={(e) => set("count", e.target.value)} autoFocus/>
          </div>
          <div className="set-field">
            <label><Hash size={13}/> BOSHLANG'ICH RAQAM (ixtiyoriy)</label>
            <input className="input" type="number" min="1" placeholder="Avtomatik — keyingi bo'sh raqamdan" value={form.startNumber} onChange={(e) => set("startNumber", e.target.value)} />
          </div>
          <div className="set-field">
            <label><MapPin size={13}/> ZONA (ixtiyoriy)</label>
            <input className="input" placeholder="Masalan: Asosiy zal, VIP xona" value={form.zone} onChange={(e) => set("zone", e.target.value)} />
          </div>
          <div className="set-field">
            <label><Users size={13}/> SIG'IMI (barchasiga, keyin har birini alohida tahrirlash mumkin)</label>
            <input className="input" type="number" min="1" placeholder="4" value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />
          </div>
          <p style={{ color: "var(--muted, #8a8a8a)", fontSize: 13, margin: "0 0 14px" }}>
            Masalan 20 kiritsangiz — 20 ta stol birdaniga yaratiladi (raqamlar ketma-ket beriladi). Keyin har bir stolni alohida ochib, sig'imi, zonasi yoki raqamini o'zgartirishingiz mumkin.
          </p>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Yaratilmoqda..." : `${count > 0 ? count : ""} ta stol yaratish`}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
