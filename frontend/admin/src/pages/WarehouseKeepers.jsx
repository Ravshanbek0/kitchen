import React, { useState } from "react";
import { Warehouse, Plus, X, KeyRound, User as UserIcon, Phone, Power, Check, Ban } from "lucide-react";
import InviteBox from "../components/InviteBox";
import ResetPasswordModal from "../components/ResetPasswordModal";

const emptyForm = { username: "", password: "", displayName: "", phone: "" };

function AddWarehouseKeeperModal({ onClose, onSave }) {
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
          <div><div className="eyebrow">OMBORCHILAR</div><h2>Yangi omborchi qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label><UserIcon size={13}/> ISM FAMILIYA</label><input className="input" placeholder="Masalan: Sardor Rashidov" value={form.displayName} onChange={(e) => set("displayName", e.target.value)} autoFocus/></div>
          <div className="set-field"><label><Phone size={13}/> TELEFON (ixtiyoriy)</label><input className="input" placeholder="+998 90 123 45 67" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          <div className="set-field"><label><UserIcon size={13}/> LOGIN</label><input className="input" placeholder="omborchi_login" value={form.username} onChange={(e) => set("username", e.target.value)} /></div>
          <div className="set-field"><label><KeyRound size={13}/> PAROL</label><input className="input" type="text" placeholder="kamida 4 ta belgi" value={form.password} onChange={(e) => set("password", e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Omborchini qo'shish"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function WarehouseKeepers({ keepers, onToggle, onAdd, onReject, onResetPassword, loading }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [resetting, setResetting] = useState(null);
  const pending = keepers.filter((k) => !k.isApproved);
  const approved = keepers.filter((k) => k.isApproved);
  const online = approved.filter((k) => k.isActive).length;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">OMBOR JAMOASI</div>
          <h1>Omborchilar <span className="dot">.</span></h1>
          <p>Xomashyo zaxirasini yuritadigan xodimlar — "Omborchi" ilovasiga kiradi, xomashyo qo'shadi va hisobga oladi.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="chip-date"><Warehouse size={15} /> {online} ta faol</div>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Omborchi qo'shish</button>
        </div>
      </div>

      <InviteBox role="warehouse_keeper" roleLabel="Omborchi" />

      {pending.length > 0 && (
        <div className="pending-list">
          {pending.map((k) => (
            <div className="pending-row" key={k.id}>
              <div className="pr-info"><b>{k.displayName}</b><small>@{k.username}{k.phone ? ` · ${k.phone}` : ""} · o'zi ro'yxatdan o'tgan, tasdiqlash kutilmoqda</small></div>
              <div className="pr-actions">
                <button className="btn btn-primary btn-sm" onClick={() => onToggle(k)}><Check size={14}/> Tasdiqlash</button>
                <button className="btn btn-ghost btn-sm" onClick={() => onReject(k)}><Ban size={14}/> Rad etish</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading ? <div className="empty-state">Yuklanmoqda...</div> : !approved.length ? (
        <div className="empty-state">
          <Warehouse size={28}/>
          <b>Hali omborchi yo'q</b>
          <p>Birinchi omborchingizni qo'shing — unga login va parol bering, yoki yuqoridagi QR/havolani bering, u o'zi ro'yxatdan o'tadi.</p>
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}><Plus size={16}/> Omborchi qo'shish</button>
        </div>
      ) : (
        <div className="courier-grid">
          {approved.map((k) => (
            <div className="courier-card" key={k.id}>
              <div className="courier-head">
                <div className="courier-avatar">{k.displayName.split(" ").map((x) => x[0]).join("").slice(0, 2)}</div>
                <div className="ch-info"><b>{k.displayName}</b><small>@{k.username}{k.phone ? ` · ${k.phone}` : ""}</small></div>
                <span className={`c-status ${k.isActive ? "online" : "offline"}`}><span className="status-dot" />{k.isActive ? "Faol" : "O'chirilgan"}</span>
              </div>
              <div className="courier-foot">
                <div className="cf-earn"><b>#{k.id}</b><small>Omborchi ID</small></div>
                <button className="row-btn" onClick={() => setResetting(k)}><KeyRound size={13}/> Parol</button>
                <button className={`courier-toggle ${k.isActive ? "on" : ""}`} onClick={() => onToggle(k)}>
                  <Power size={14}/> {k.isActive ? "O'chirish" : "Qayta faollashtirish"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && <AddWarehouseKeeperModal onClose={() => setModalOpen(false)} onSave={onAdd} />}
      {resetting && <ResetPasswordModal member={resetting} onClose={() => setResetting(null)} onSave={onResetPassword} />}
    </div>
  );
}
