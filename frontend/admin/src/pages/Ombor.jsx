import React, { useEffect, useMemo, useState } from "react";
import { Boxes, Plus, X, Package, Scale, AlertTriangle, Trash2, ListPlus, ArrowDownUp } from "lucide-react";
import { api } from "../api";

const UNIT_LABEL = { kg: "kg", l: "litr", dona: "dona", g: "gramm" };
const REASON_LABEL = { restock: "Kirim (yetkazib berildi)", waste: "Chiqindi / yaroqsiz", adjustment: "Qo'lda tuzatish (inventarizatsiya)" };

function fmt(n) {
  return new Intl.NumberFormat("uz-UZ", { maximumFractionDigits: 2 }).format(Number(n) || 0);
}

const emptyIngredient = { name: "", unit: "kg", barcode: "", stockQty: 0, lowStockThreshold: 0, costPerUnit: 0 };

function IngredientModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState(initial || emptyIngredient);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const valid = form.name.trim().length > 0;

  // Qidiruv maydoni ikki xil ishlaydi: (1) nomini yoza boshlasa — katalogdan qidirib
  // ro'yxat chiqadi; (2) qo'l skaneri bilan shtrix kodni skanerlasa (raqamlar + Enter,
  // xuddi klaviaturadan terilgandek kelishi) — pastdagi onKeyDown shtrix kod bo'yicha
  // avtomatik topadi.
  useEffect(() => {
    if (initial) return;
    const q = query.trim();
    if (q.length < 2) { setSuggestions([]); return; }
    const timer = setTimeout(() => {
      api.searchIngredientCatalog(q).then(setSuggestions).catch(() => setSuggestions([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, initial]);

  const pickSuggestion = (item) => {
    setForm((f) => ({ ...f, name: item.name, unit: item.unit, barcode: item.barcode || f.barcode }));
    setQuery("");
    setSuggestions([]);
  };

  const handleScanKeyDown = async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = query.trim();
    if (!code || !/^\d{6,}$/.test(code)) return; // oddiy matn — qidiruv o'zi davom etadi
    try {
      const found = await api.lookupIngredientBarcode(code);
      if (found.length) {
        pickSuggestion(found[0]);
      } else {
        // Katalogda yo'q — shtrix kodni saqlab qo'yamiz, nomini qo'lda kiritadi;
        // keyingi safar shu kod bilan avtomatik topiladi.
        setForm((f) => ({ ...f, barcode: code }));
        setQuery("");
        setSuggestions([]);
      }
    } catch {
      /* internet yo'q yoki server xato — qo'lda kiritishga qoladi */
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave({
        ...form,
        stockQty: Number(form.stockQty) || 0,
        lowStockThreshold: Number(form.lowStockThreshold) || 0,
        costPerUnit: Number(form.costPerUnit) || 0,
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
          <div><div className="eyebrow">OMBOR</div><h2>{initial ? "Xomashyoni tahrirlash" : "Yangi xomashyo qo'shish"}</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          {!initial && (
            <div className="set-field catalog-search">
              <label>QIDIRISH yoki SHTRIX KOD SKANERLASH</label>
              <input
                className="input"
                placeholder="Nomini yozing yoki qo'l skaneri bilan shtrix kodni o'qiting..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleScanKeyDown}
                autoFocus
              />
              {suggestions.length > 0 && (
                <div className="catalog-dropdown">
                  {suggestions.map((item) => (
                    <button type="button" key={item.id} className="catalog-option" onClick={() => pickSuggestion(item)}>
                      <b>{item.name}</b><small>{item.categoryLabel} · {UNIT_LABEL[item.unit]}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="set-field"><label>NOMI</label><input className="input" placeholder="Masalan: Guruch" value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="set-field"><label>BIRLIK</label><select className="select" value={form.unit} onChange={(e) => set("unit", e.target.value)}>{Object.entries(UNIT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div className="set-field"><label>SHTRIX KOD (ixtiyoriy)</label><input className="input" placeholder="Qadoqlangan mahsulot bo'lsa" value={form.barcode} onChange={(e) => set("barcode", e.target.value)} /></div>
          <div className="set-field"><label>BOSHLANG'ICH ZAXIRA</label><input className="input" type="number" min="0" step="0.01" value={form.stockQty} onChange={(e) => set("stockQty", e.target.value)} /></div>
          <div className="set-field"><label>PAST ZAXIRA CHEGARASI</label><input className="input" type="number" min="0" step="0.01" value={form.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} /></div>
          <div className="set-field"><label>TANNARXI (so'm / birlik)</label><input className="input" type="number" min="0" value={form.costPerUnit} onChange={(e) => set("costPerUnit", e.target.value)} /></div>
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

function MovementModal({ ingredient, ingredients, onClose, onSave }) {
  const [ingredientId, setIngredientId] = useState(ingredient?.id || ingredients[0]?.id || "");
  const [reason, setReason] = useState("restock");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = ingredientId && Number(qty) !== 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      const signed = reason === "restock" ? Math.abs(Number(qty)) : -Math.abs(Number(qty));
      await onSave({ ingredientId: Number(ingredientId), reason, changeQty: signed, note });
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
          <div><div className="eyebrow">OMBOR HARAKATI</div><h2>Zaxirani o'zgartirish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label>XOMASHYO</label><select className="select" value={ingredientId} onChange={(e) => setIngredientId(e.target.value)}>{ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({UNIT_LABEL[i.unit]})</option>)}</select></div>
          <div className="set-field"><label>SABAB</label><select className="select" value={reason} onChange={(e) => setReason(e.target.value)}>{Object.entries(REASON_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div className="set-field"><label>MIQDOR {reason === "restock" ? "(qo'shiladi)" : "(ayiriladi)"}</label><input className="input" type="number" min="0" step="0.01" placeholder="0" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
          <div className="set-field"><label>IZOH (ixtiyoriy)</label><input className="input" placeholder="Masalan: Bozordan yetkazib berildi" value={note} onChange={(e) => setNote(e.target.value)} /></div>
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

function AddRecipeItemModal({ products, ingredients, defaultProductId, onClose, onSave }) {
  const [productId, setProductId] = useState(defaultProductId || products[0]?.id || "");
  const [ingredientId, setIngredientId] = useState(ingredients[0]?.id || "");
  const [qty, setQty] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = productId && ingredientId && Number(qty) > 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true); setError("");
    try {
      await onSave({ productId: Number(productId), ingredientId: Number(ingredientId), quantityPerUnit: Number(qty) });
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
          <div><div className="eyebrow">RETSEPT</div><h2>Ingredient qo'shish</h2></div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="set-field"><label>MAHSULOT</label><select className="select" value={productId} onChange={(e) => setProductId(e.target.value)}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="set-field"><label>XOMASHYO</label><select className="select" value={ingredientId} onChange={(e) => setIngredientId(e.target.value)}>{ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({UNIT_LABEL[i.unit]})</option>)}</select></div>
          <div className="set-field"><label>1 PORSIYAGA SARF</label><input className="input" type="number" min="0" step="0.001" placeholder="0.000" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
            <button type="submit" className="btn btn-primary" disabled={!valid || busy}>{busy ? "Saqlanmoqda..." : "Qo'shish"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Ombor({ ingredients, loading, onAddIngredient, onUpdateIngredient, onDeleteIngredient, onRefreshIngredients, notify }) {
  const [tab, setTab] = useState("ombor");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [recipeItems, setRecipeItems] = useState([]);
  const [recipeLoading, setRecipeLoading] = useState(false);

  useEffect(() => {
    api.listProducts().then((list) => {
      setProducts(list);
      if (list.length && !selectedProductId) setSelectedProductId(list[0].id);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedProductId) return;
    setRecipeLoading(true);
    api.listRecipeItems(selectedProductId).then(setRecipeItems).catch(() => {}).finally(() => setRecipeLoading(false));
  }, [selectedProductId]);

  const shown = ingredients.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()));
  const lowCount = ingredients.filter((i) => i.isLow).length;

  const saveMovement = async (payload) => {
    await api.createStockMovement(payload);
    notify?.("Ombor harakati saqlandi");
    onRefreshIngredients?.();
  };

  const saveRecipeItem = async (payload) => {
    const created = await api.createRecipeItem(payload);
    if (String(payload.productId) === String(selectedProductId)) setRecipeItems((list) => [...list, created]);
    notify?.("Retseptga ingredient qo'shildi");
  };

  const deleteRecipeItem = async (item) => {
    await api.deleteRecipeItem(item.id);
    setRecipeItems((list) => list.filter((r) => r.id !== item.id));
    notify?.(`${item.ingredientName} retseptdan olib tashlandi`);
  };

  const selectedProduct = useMemo(() => products.find((p) => String(p.id) === String(selectedProductId)), [products, selectedProductId]);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">OMBOR VA RETSEPTLAR</div>
          <h1>Ombor <span className="dot">.</span></h1>
          <p>Xomashyo zaxiralari va har bir taom uchun retsept (necha kilogramm/dona ketishi) — buyurtma tayyorlanganda avtomatik kamayadi.</p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {lowCount > 0 && <div className="chip-date" style={{ color: "#b5431f" }}><AlertTriangle size={15} /> {lowCount} ta kam qoldi</div>}
          <div className="chip-date"><Boxes size={15} /> {ingredients.length} ta xomashyo</div>
        </div>
      </div>

      <div className="cat-filter" style={{ marginBottom: 16 }}>
        <button className={tab === "ombor" ? "on" : ""} onClick={() => setTab("ombor")}>Omborxona</button>
        <button className={tab === "retseptlar" ? "on" : ""} onClick={() => setTab("retseptlar")}>Retseptlar (BOM)</button>
      </div>

      {tab === "ombor" ? (
        <div className="table-card">
          <div className="table-toolbar">
            <span className="table-count">Xomashyo zaxiralari</span>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-ghost" onClick={() => setModal({ type: "movement" })}><ArrowDownUp size={15}/> Harakat qo'shish</button>
              <button className="btn btn-primary" onClick={() => setModal({ type: "ingredient" })}><Plus size={16}/> Xomashyo qo'shish</button>
            </div>
          </div>
          {loading ? <div className="empty-state">Yuklanmoqda...</div> : !ingredients.length ? (
            <div className="empty-state">
              <Package size={28}/>
              <b>Hali xomashyo yo'q</b>
              <p>Guruch, go'sht, sabzavot kabi xomashyolarni shu yerga qo'shing.</p>
              <button className="btn btn-primary" onClick={() => setModal({ type: "ingredient" })}><Plus size={16}/> Xomashyo qo'shish</button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>XOMASHYO</th><th>BIRLIK</th><th>ZAXIRA</th><th>PAST CHEGARA</th><th>TANNARX</th><th>HOLATI</th><th /></tr></thead>
                <tbody>
                  {shown.map((i) => (
                    <tr key={i.id}>
                      <td><b>{i.name}</b></td>
                      <td>{UNIT_LABEL[i.unit]}</td>
                      <td><b>{fmt(i.stockQty)}</b> {UNIT_LABEL[i.unit]}</td>
                      <td>{fmt(i.lowStockThreshold)} {UNIT_LABEL[i.unit]}</td>
                      <td>{fmt(i.costPerUnit)} so'm</td>
                      <td><span className={`tier-badge ${i.isLow ? "oddiy" : "doimiy"}`}>{i.isLow ? "Kam qoldi" : "Yetarli"}</span></td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <button className="row-btn" onClick={() => setModal({ type: "ingredient", ingredient: i })}>Tahrirlash</button>
                        <button className="row-btn" onClick={() => onDeleteIngredient(i)}><Trash2 size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="table-card">
          <div className="table-toolbar">
            <select className="select" style={{ maxWidth: 260 }} value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)}>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button className="btn btn-primary" onClick={() => setModal({ type: "recipe" })}><ListPlus size={16}/> Ingredient qo'shish</button>
          </div>
          {recipeLoading ? <div className="empty-state">Yuklanmoqda...</div> : !recipeItems.length ? (
            <div className="empty-state">
              <Scale size={28}/>
              <b>{selectedProduct ? `${selectedProduct.name} uchun retsept yo'q` : "Mahsulot tanlang"}</b>
              <p>Bu taom uchun qaysi xomashyodan qancha ketishini qo'shing — buyurtma tayyorlanganda ombordan avtomatik yechiladi.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>XOMASHYO</th><th>1 PORSIYAGA SARF</th><th /></tr></thead>
                <tbody>
                  {recipeItems.map((r) => (
                    <tr key={r.id}>
                      <td><b>{r.ingredientName}</b></td>
                      <td>{fmt(r.quantityPerUnit)} {UNIT_LABEL[r.ingredientUnit]}</td>
                      <td><button className="row-btn" onClick={() => deleteRecipeItem(r)}><Trash2 size={13} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {modal?.type === "ingredient" && (
        <IngredientModal
          initial={modal.ingredient}
          onClose={() => setModal(null)}
          onSave={(data) => (modal.ingredient ? onUpdateIngredient(modal.ingredient.id, data) : onAddIngredient(data))}
        />
      )}
      {modal?.type === "movement" && (
        <MovementModal ingredients={ingredients} onClose={() => setModal(null)} onSave={saveMovement} />
      )}
      {modal?.type === "recipe" && (
        <AddRecipeItemModal products={products} ingredients={ingredients} defaultProductId={selectedProductId} onClose={() => setModal(null)} onSave={saveRecipeItem} />
      )}
    </div>
  );
}
