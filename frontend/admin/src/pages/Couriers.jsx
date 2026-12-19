import React, { useState } from "react";
import { Bike, Plus, X, KeyRound, User as UserIcon, Phone, Power, Check, Ban } from "lucide-react";
import InviteBox from "../components/InviteBox";
import ResetPasswordModal from "../components/ResetPasswordModal";

const emptyForm = { username: "", password: "", displayName: "", phone: "" };

function AddCourierModal({ onClose, onSave }) {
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
          <div><div className="eyebrow">KURYERLAR</div><h2>Yangi kuryer qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label><UserIcon size={13}/> ISM FAMILIYA</label><input className="input" placeholder="Masalan: Akmal Karimov" value={form.displayName} onChange={(e) => set("displayName", e.target.value)} autoFocus/></div>
          <div className="set-field"><label><Phone size={13}/> TELEFON (ixtiyoriy)</label><input className="input" placeholder="+998 90 123 45 67" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="set-field"><label><UserIcon size={13}/> LOGIN</label><input className="input" placeholder="kuryer_login" value={form.username} onChange={(e) => set("username", e.target.value)} /></div>
          <div className="set-field"><label><KeyRound size={13}/> PAROL</label><input className="input" type="text" placeholder="kamida 4 ta belgi" value={form.password} onChange={(e) => set("password", e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Kuryerni qo'shish"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Couriers({ couriers, onToggle, onAdd, onReject, onResetPassword, loading }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [resetting, setResetting] = useState(null);
  const pending = couriers.filter((c) => !c.isApproved);
  const approved = couriers.filter((c) => c.isApproved);
  const online = approved.filter((c) => c.isActive).length;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">YETKAZIB BERISH JAMOASI</div>
          <h1>Kuryerlar <span className="dot">.</span></h1>
          <p>Kuryerlaringizni shu yerda qo'shasiz — ularga login va parol bering, ular shu bilan kuryer ilovasiga kiradi.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="chip-date"><Bike size={15} /> {online} ta faol</div>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Kuryer qo'shish</button>
        </div>
      </div>

      <InviteBox role="courier" roleLabel="Kuryer" />

      {pending.length > 0 && (
        <div className="pending-list">
          {pending.map((c) => (
            <div className="pending-row" key={c.id}>
              <div className="pr-info"><b>{c.displayName}</b><small>@{c.username}{c.phone ? ` · ${c.phone}` : ""} · o'zi ro'yxatdan o'tgan, tasdiqlash kutilmoqda</small></div>
              <div className="pr-actions">
                <button className="btn btn-primary btn-sm" onClick={() => onToggle(c)}><Check size={14}/> Tasdiqlash</button>
                <button className="btn btn-ghost btn-sm" onClick={() => onReject(c)}><Ban size={14}/> Rad etish</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading ? <div className="empty-state">Yuklanmoqda...</div> : !approved.length ? (
        <div className="empty-state">
          <Bike size={28}/>
          <b>Hali kuryer yo'q</b>
          <p>Birinchi kuryeringizni qo'shing — unga login va parol bering, yoki yuqoridagi QR/havolani bering, u o'zi ro'yxatdan o'tadi.</p>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Kuryer qo'shish</button>
        </div>
      ) : (
        <div className="courier-grid">
          {approved.map((c) => (
            <div className="courier-card" key={c.id}>
              <div className="courier-head">
                <div className="courier-avatar">{c.displayName.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
                <div className="ch-info"><b>{c.displayName}</b><small>@{c.username}{c.phone ? ` · ${c.phone}` : ""}</small></div>
                <span className={`c-status ${c.isActive ? "online" : "offline"}`}><span className="status-dot" />{c.isActive ? "Faol" : "O'chirilgan"}</span>
              </div>
              <div className="courier-foot">
                <div className="cf-earn"><b>#{c.id}</b><small>Kuryer ID</small></div>
                <button className="row-btn" onClick={() => setResetting(c)}><KeyRound size={13}/> Parol</button>
                <button className={`courier-toggle ${c.isActive ? "on" : ""}`} onClick={() => onToggle(c)}>
                  <Power size={14}/> {c.isActive ? "O'chirish" : "Qayta faollashtirish"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && <AddCourierModal onClose={() => setModalOpen(false)} onSave={onAdd} />}
      {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} onSave={onResetPassword} />}
    </div>
  );
}
