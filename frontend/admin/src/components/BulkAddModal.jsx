import React, { useRef, useState } from "react";
import { X, Upload, Image as ImageIcon, FileSpreadsheet, Trash2, AlertCircle, Loader2, Download } from "lucide-react";
import * as XLSX from "xlsx";
import { api } from "../api";

const HEADER_ALIASES = {
  name: ["name", "nomi", "nom", "taom", "mahsulot"],
  price: ["price", "narx", "narxi"],
  category: ["category", "kategoriya", "bolim", "bo'lim"],
  weight: ["weight", "ogirlik", "og'irlik", "hajm"],
  time: ["time", "vaqt", "tayyorlanish"],
  description: ["description", "tavsif", "izoh"],
  imageurl: ["imageurl", "rasm", "image"],
};

function slugHeader(h) {
  return String(h || "").trim().toLowerCase().replace(/['’`]/g, "").replace(/[^a-z0-9]/g, "");
}

function matchKey(header) {
  const norm = slugHeader(header);
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.some((a) => slugHeader(a) === norm)) return key === "imageurl" ? "imageUrl" : key;
  }
  return null;
}

let rowSeq = 0;
const makeRow = (data) => ({
  _id: ++rowSeq, name: "", price: "", category: "", weight: "", time: "", description: "", imageUrl: "", ...data,
});

export default function BulkAddModal({ categories, onClose, onSubmit }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { Nomi: "Qozon kabob", Narxi: 45000, Kategoriya: "Issiq taomlar", "Og'irligi": "350 g", Vaqt: "25-30 daq.", Tavsif: "", Rasm: "" },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Menyu");
    XLSX.writeFile(wb, "menyu-shablon.xlsx");
  };

  const handleExcelFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const wb = XLSX.read(reader.result, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        if (!data.length) { setError("Fayl bo'sh yoki o'qib bo'lmadi"); return; }
        const keyMap = {};
        Object.keys(data[0]).forEach((h) => { const k = matchKey(h); if (k) keyMap[h] = k; });
        const parsed = data
          .map((r) => {
            const row = makeRow({});
            Object.entries(keyMap).forEach(([header, key]) => {
              row[key] = r[header] != null ? String(r[header]).trim() : "";
            });
            if (row.price) row.price = row.price.replace(/[^\d.]/g, "");
            return row;
          })
          .filter((r) => r.name);
        if (!parsed.length) { setError("Jadvalda taom nomi ustuni topilmadi — shablonni yuklab olib solishtiring"); return; }
        setRows((prev) => [...prev, ...parsed]);
      } catch {
        setError("Faylni o'qib bo'lmadi — .xlsx yoki .csv formatida ekanini tekshiring");
      }
    };
    reader.onerror = () => setError("Faylni o'qib bo'lmadi");
    reader.readAsArrayBuffer(file);
  };

  const handleImageFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    setBusyLabel("Rasm AI yordamida tahlil qilinmoqda...");
    try {
      const { items } = await api.analyzeMenuImage(file);
      const parsed = items.map((it) => makeRow({ name: it.name, price: String(it.price), category: it.category || "" }));
      setRows((prev) => [...prev, ...parsed]);
    } catch (err) {
      setError(err.message || "Rasmni tahlil qilishda xatolik yuz berdi");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const updateRow = (id, key, value) => setRows((prev) => prev.map((r) => (r._id === id ? { ...r, [key]: value } : r)));
  const removeRow = (id) => setRows((prev) => prev.filter((r) => r._id !== id));

  const validRows = rows.filter((r) => r.name.trim() && Number(r.price) > 0);
  const invalidCount = rows.length - validRows.length;

  const submit = async () => {
    if (!validRows.length || busy) return;
    setBusy(true); setBusyLabel("Saqlanmoqda..."); setError("");
    try {
      const items = validRows.map((r) => ({
        name: r.name.trim(),
        price: Number(r.price),
        category: r.category.trim() || undefined,
        weight: r.weight.trim(),
        time: r.time.trim(),
        description: r.description.trim(),
        imageUrl: r.imageUrl.trim(),
      }));
      await onSubmit(items);
      onClose();
    } catch (err) {
      setError(err.message || "Saqlashda xatolik yuz berdi");
    } finally {
      setBusy(false); setBusyLabel("");
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-wide">
        <div className="modal-head">
          <div><div className="eyebrow">MENYU</div><h2>Ommaviy qo'shish</h2></div>
          <button type="button" className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="bulk-sources">
          <button type="button" className="bulk-source-btn" onClick={() => fileInputRef.current?.click()} disabled={busy}>
            <FileSpreadsheet size={18} /> Excel fayldan
          </button>
          <button type="button" className="bulk-source-btn" onClick={() => imageInputRef.current?.click()} disabled={busy}>
            <ImageIcon size={18} /> Menyu rasmidan (AI)
          </button>
          <button type="button" className="bulk-source-link" onClick={downloadTemplate}>
            <Download size={14} /> Shablon
          </button>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelFile} style={{ display: "none" }} />
          <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageFile} style={{ display: "none" }} />
        </div>

        {busy && busyLabel && (
          <div className="scan-hint"><Loader2 size={14} className="spin-icon" /> {busyLabel}</div>
        )}
        {error && <div className="form-error"><AlertCircle size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{error}</div>}

        {rows.length > 0 ? (
          <>
            <div className="bulk-table-wrap">
              <table className="bulk-table">
                <thead>
                  <tr><th>Nomi</th><th>Narxi</th><th>Kategoriya</th><th>Og'irligi</th><th /></tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const invalid = !r.name.trim() || !(Number(r.price) > 0);
                    return (
                      <tr key={r._id} className={invalid ? "invalid" : ""}>
                        <td><input className="input" value={r.name} onChange={(e) => updateRow(r._id, "name", e.target.value)} placeholder="Taom nomi" /></td>
                        <td><input className="input" type="number" min="0" value={r.price} onChange={(e) => updateRow(r._id, "price", e.target.value)} placeholder="0" /></td>
                        <td><input className="input" list="bulk-categories" value={r.category} onChange={(e) => updateRow(r._id, "category", e.target.value)} placeholder="—" /></td>
                        <td><input className="input" value={r.weight} onChange={(e) => updateRow(r._id, "weight", e.target.value)} placeholder="—" /></td>
                        <td><button type="button" className="row-btn danger" onClick={() => removeRow(r._id)} title="O'chirish"><Trash2 size={13} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <datalist id="bulk-categories">
                {categories.map((c) => <option key={c.id} value={c.name} />)}
              </datalist>
            </div>
            <div className="bulk-summary">
              {validRows.length} ta taom qo'shishga tayyor{invalidCount > 0 ? `, ${invalidCount} tasida nomi yoki narxi to'ldirilmagan` : ""}.
            </div>
          </>
        ) : (
          !busy && (
            <div className="empty-state">
              <Upload size={22} />
              <p>Excel fayl tanlang yoki menyu rasmini (foto/skrinshot) yuklang — taomlar shu yerda ro'yxat bo'lib chiqadi, tekshirib so'ng birdan qo'shasiz.</p>
            </div>
          )
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Yopish</button>
          <button type="button" className="btn btn-primary" disabled={!validRows.length || busy} onClick={submit}>
            {busy ? "Saqlanmoqda..." : validRows.length ? `${validRows.length} ta taomni qo'shish` : "Taomni qo'shish"}
          </button>
        </div>
      </div>
    </div>
  );
}
