import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode, Copy, RefreshCw, Ban, Check } from "lucide-react";
import { api } from "../api";
import { APP_URLS } from "../appUrls";

// Admin bir marta tayyorlab qo'ygan "taklif havolasi" — afitsant/kuryer/omborchi shu
// QR/link orqali o'zi ro'yxatdan o'tadi (ariza "Kutilmoqda" ro'yxatga tushadi, admin
// tasdiqlamaguncha tizimga kira olmaydi).
export default function InviteBox({ role, roleLabel }) {
  const [invite, setInvite] = useState(null);
  const [qrSrc, setQrSrc] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const link = invite ? `${APP_URLS[role]}/register/${invite.token}` : "";

  useEffect(() => {
    api.getInvite(role).then(setInvite).catch(() => {});
  }, [role]);

  useEffect(() => {
    if (!link) return;
    QRCode.toDataURL(link, { width: 120, margin: 1, color: { dark: "#1c1917" } }).then(setQrSrc).catch(() => {});
  }, [link]);

  const copy = () => {
    navigator.clipboard?.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const rotate = async () => {
    setBusy(true);
    try {
      setInvite(await api.rotateInvite(role));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async () => {
    setBusy(true);
    try {
      setInvite(await api.revokeInvite(role));
    } finally {
      setBusy(false);
    }
  };

  if (!invite) return null;

  return (
    <div className="invite-box">
      {qrSrc && !invite.isRevoked && <img src={qrSrc} alt="QR" className="invite-qr" />}
      <div className="invite-body">
        <div className="invite-title"><QrCode size={15} /> {roleLabel} uchun taklif havolasi</div>
        {invite.isRevoked ? (
          <p className="invite-hint">Havola yopilgan — yangi {roleLabel.toLowerCase()} o'zi ro'yxatdan o'ta olmaydi.</p>
        ) : (
          <>
            <p className="invite-hint">
              Ushbu QR'ni yoki havolani {roleLabel.toLowerCase()}ga bering — u o'zi ro'yxatdan o'tadi, siz esa
              pastdagi ro'yxatda tasdiqlaysiz.
            </p>
            <div className="invite-link-row">
              <code className="invite-link">{link}</code>
              <button className="btn btn-ghost btn-sm" onClick={copy}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Nusxalandi" : "Nusxalash"}
              </button>
            </div>
          </>
        )}
        <div className="invite-actions">
          <button className="btn btn-ghost btn-sm" onClick={rotate} disabled={busy}>
            <RefreshCw size={14} /> {invite.isRevoked ? "Qayta ochish" : "Yangilash"}
          </button>
          {!invite.isRevoked && (
            <button className="btn btn-ghost btn-sm" onClick={revoke} disabled={busy}>
              <Ban size={14} /> Yopish
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
