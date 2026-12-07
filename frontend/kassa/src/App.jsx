import { useMemo, useState } from 'react'

const PRODUCTS = [
  { id: 1, name: 'Osh', price: 35000 },
  { id: 2, name: 'Lagʼmon', price: 32000 },
  { id: 3, name: 'Shashlik', price: 28000 },
  { id: 4, name: 'Somsa', price: 12000 },
  { id: 5, name: 'Choy', price: 5000 },
  { id: 6, name: 'Salat', price: 18000 },
  { id: 7, name: 'Non', price: 3000 },
  { id: 8, name: 'Kola', price: 10000 },
]

export default function App() {
  const [cart, setCart] = useState([])
  const [paid, setPaid] = useState(null)

  const add = (p) =>
    setCart((c) => {
      const found = c.find((i) => i.id === p.id)
      if (found) return c.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i))
      return [...c, { ...p, qty: 1 }]
    })

  const removeOne = (id) =>
    setCart((c) =>
      c.flatMap((i) => (i.id === id ? (i.qty > 1 ? [{ ...i, qty: i.qty - 1 }] : []) : [i])),
    )

  const total = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart])

  const pay = (method) => {
    if (!cart.length) return
    setPaid({ method, total, time: new Date().toLocaleTimeString('ru-RU') })
    setCart([])
  }

  return (
    <div className="pos">
      <section className="products">
        <h2>Mahsulotlar</h2>
        <div className="grid">
          {PRODUCTS.map((p) => (
            <button key={p.id} className="prod" onClick={() => add(p)}>
              <span className="pname">{p.name}</span>
              <span className="pprice">{p.price.toLocaleString('ru-RU')}</span>
            </button>
          ))}
        </div>
      </section>

      <aside className="check">
        <h2>Chek</h2>
        <div className="items">
          {cart.length === 0 && <p className="empty">Savat bo'sh</p>}
          {cart.map((i) => (
            <div key={i.id} className="line" onClick={() => removeOne(i.id)}>
              <span>
                {i.name} × {i.qty}
              </span>
              <span>{(i.price * i.qty).toLocaleString('ru-RU')}</span>
            </div>
          ))}
        </div>

        <div className="total">
          <span>Jami:</span>
          <strong>{total.toLocaleString('ru-RU')} so'm</strong>
        </div>

        <div className="pay">
          <button className="cash" onClick={() => pay('Naqd')}>Naqd</button>
          <button className="card" onClick={() => pay('Karta')}>Karta</button>
        </div>

        {paid && (
          <div className="receipt">
            ✓ {paid.method} · {paid.total.toLocaleString('ru-RU')} so'm · {paid.time}
          </div>
        )}
      </aside>
    </div>
  )
}
