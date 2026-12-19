import React, { useState } from "react";
import { ShoppingBag, Plus, X, KeyRound, User as UserIcon, Phone, Power } from "lucide-react";
import ResetPasswordModal from "../components/ResetPasswordModal";

const emptyForm = { username: "", password: "", displayName: "", phone: "" };

function AddCashierModal({ onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const valid = form.username.trim().length >= 3 && form.password.length >= 4 && form.displayName.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave(form);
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
          <div><div className="eyebrow">KASSIRLAR</div><h2>Yangi kassir qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label><UserIcon size={13}/> ISM FAMILIYA</label><input className="input" placeholder="Masalan: Shahnoza Rahimova" value={form.displayName} onChange={(e) => set("displayName", e.target.value)} autoFocus/></div>
          <div className="set-field"><label><Phone size={13}/> TELEFON (ixtiyoriy)</label><input className="input" placeholder="+998 90 123 45 67" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="set-field"><label><UserIcon size={13}/> LOGIN</label><input className="input" placeholder="kassir_login" value={form.username} onChange={(e) => set("username", e.target.value)} /></div>
          <div className="set-field"><label><KeyRound size={13}/> PAROL</label><input className="input" type="text" placeholder="kamida 4 ta belgi" value={form.password} onChange={(e) => set("password", e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Kassirni qo'shish"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Cashiers({ cashiers, onToggle, onAdd, onResetPassword, loading }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [resetting, setResetting] = useState(null);
  const online = cashiers.filter((c) => c.isActive).length;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">KASSA JAMOASI</div>
          <h1>Kassirlar <span className="dot">.</span></h1>
          <p>Kassa (POS) ilovasiga kiradigan xodimlarni shu yerda qo'shasiz — ularga login va parol bering.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="chip-date"><ShoppingBag size={15} /> {online} ta faol</div>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Kassir qo'shish</button>
        </div>
      </div>

      {loading ? <div className="empty-state">Yuklanmoqda...</div> : !cashiers.length ? (
        <div className="empty-state">
          <ShoppingBag size={28}/>
          <b>Hali kassir yo'q</b>
          <p>Birinchi kassiringizni qo'shing — unga login va parol bering, u shu bilan kassa ilovasiga kiradi.</p>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Kassir qo'shish</button>
        </div>
      ) : (
        <div className="courier-grid">
          {cashiers.map((c) => (
            <div className="courier-card" key={c.id}>
              <div className="courier-head">
                <div className="courier-avatar">{c.displayName.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
                <div className="ch-info"><b>{c.displayName}</b><small>@{c.username}{c.phone ? ` · ${c.phone}` : ""}</small></div>
                <span className={`c-status ${c.isActive ? "online" : "offline"}`}><span className="status-dot" />{c.isActive ? "Faol" : "O'chirilgan"}</span>
              </div>
              <div className="courier-foot">
                <div className="cf-earn"><b>#{c.id}</b><small>Kassir ID</small></div>
                <button className="row-btn" onClick={() => setResetting(c)}><KeyRound size={13}/> Parol</button>
                <button className={`courier-toggle ${c.isActive ? "on" : ""}`} onClick={() => onToggle(c)}>
                  <Power size={14}/> {c.isActive ? "O'chirish" : "Qayta faollashtirish"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && <AddCashierModal onClose={() => setModalOpen(false)} onSave={onAdd} />}
      {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} onSave={onResetPassword} />}
    </div>
  );
}
