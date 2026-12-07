import { useState } from 'react'

const INITIAL_ORDERS = [
  { id: 1024, address: 'Chilonzor 9-kvartal, 12-uy', total: 85000, status: 'new' },
  { id: 1025, address: 'Yunusobod 4-mavze, 7-uy', total: 142000, status: 'new' },
]

const STATUS_LABEL = {
  new: 'Yangi',
  accepted: 'Qabul qilindi',
  delivered: 'Yetkazildi',
}

export default function App() {
  const [orders, setOrders] = useState(INITIAL_ORDERS)

  const update = (id, status) =>
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)))

  return (
    <div className="app">
      <header className="topbar">
        <h1>🛵 Kuryer</h1>
        <span className="badge">{orders.filter((o) => o.status !== 'delivered').length} faol</span>
      </header>

      <main className="list">
        {orders.map((o) => (
          <article key={o.id} className={`card status-${o.status}`}>
            <div className="card-head">
              <strong>#{o.id}</strong>
              <span className="pill">{STATUS_LABEL[o.status]}</span>
            </div>
            <p className="addr">{o.address}</p>
            <p className="total">{o.total.toLocaleString('ru-RU')} so'm</p>

            <div className="actions">
              {o.status === 'new' && (
                <button onClick={() => update(o.id, 'accepted')}>Qabul qilish</button>
              )}
              {o.status === 'accepted' && (
                <button className="success" onClick={() => update(o.id, 'delivered')}>
                  Yetkazildi (naqd olindi)
                </button>
              )}
              {o.status === 'delivered' && <span className="done">✓ Yopildi</span>}
            </div>
          </article>
        ))}
      </main>
    </div>
  )
}
