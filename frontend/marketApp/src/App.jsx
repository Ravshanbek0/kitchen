import { useMemo, useState } from 'react'

const MENU = [
  { id: 1, name: 'Osh', price: 35000, emoji: '🍚' },
  { id: 2, name: 'Lagʼmon', price: 32000, emoji: '🍜' },
  { id: 3, name: 'Shashlik', price: 28000, emoji: '🍢' },
  { id: 4, name: 'Somsa', price: 12000, emoji: '🥟' },
  { id: 5, name: 'Choy', price: 5000, emoji: '🫖' },
]

export default function App() {
  const [cart, setCart] = useState({})

  const add = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }))
  const remove = (id) =>
    setCart((c) => {
      const n = (c[id] || 0) - 1
      const next = { ...c }
      if (n <= 0) delete next[id]
      else next[id] = n
      return next
    })

  const total = useMemo(
    () =>
      Object.entries(cart).reduce((sum, [id, qty]) => {
        const item = MENU.find((m) => m.id === Number(id))
        return sum + (item ? item.price * qty : 0)
      }, 0),
    [cart],
  )

  const count = Object.values(cart).reduce((a, b) => a + b, 0)

  return (
    <div className="app">
      <header className="topbar">
        <h1>🍽️ Milliy Taomlar</h1>
      </header>

      <main className="menu">
        {MENU.map((item) => (
          <article key={item.id} className="dish">
            <div className="emoji">{item.emoji}</div>
            <div className="info">
              <h3>{item.name}</h3>
              <p>{item.price.toLocaleString('ru-RU')} so'm</p>
            </div>
            <div className="qty">
              {cart[item.id] ? (
                <>
                  <button onClick={() => remove(item.id)}>−</button>
                  <span>{cart[item.id]}</span>
                </>
              ) : null}
              <button className="add" onClick={() => add(item.id)}>+</button>
            </div>
          </article>
        ))}
      </main>

      {count > 0 && (
        <footer className="checkout">
          <span>{count} ta taom</span>
          <button>{total.toLocaleString('ru-RU')} so'm · Buyurtma berish</button>
        </footer>
      )}
    </div>
  )
}
