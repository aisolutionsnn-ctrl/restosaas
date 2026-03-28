"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { useCart } from '../../components/CartProvider'

const API_BASE = 'http://localhost:4000/api'
const HEADERS = { 'x-tenant-slug': 'burger-republic', 'Content-Type': 'application/json' }

export default function StorefrontDemo() {
  const router = useRouter()
  const { items: cartItems, addItem, total } = useCart()
  const [categories, setCategories] = useState<any[]>([])
  const [items, setItems] = useState<any[]>([])
  const [activeCategory, setActiveCategory] = useState<string>('all')

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/menu/categories`, { headers: HEADERS }),
      fetch(`${API_BASE}/menu/items`, { headers: HEADERS })
    ]).then(async ([resC, resI]) => {
      if (!resC.ok || !resI.ok) throw new Error('Meni se ne može učitati sa servera.')
      setCategories(await resC.json())
      setItems(await resI.json())
    }).catch(console.error)
  }, [])

  const filteredItems = items.filter(i => activeCategory === 'all' || i.categoryId === activeCategory || i.category === activeCategory)

  // Floating Cart Bar component
  const FloatingCart = () => {
    if (cartItems.length === 0) return null
    return (
      <motion.div 
        initial={{ y: 100, opacity: 0 }} 
        animate={{ y: 0, opacity: 1 }} 
        style={{ position: 'fixed', bottom: 0, left: 0, right: 0, padding: '1.5rem', background: '#ffffff', borderTop: '1px solid #e9ecef', boxShadow: '0 -4px 16px rgba(0,0,0,0.1)', zIndex: 50 }}
      >
        <button className="btn btn-primary w-full" style={{ padding: '1rem', fontSize: '1.1rem', justifyContent: 'space-between' }} onClick={() => router.push('/checkout')}>
          <span>🛍️ Tvoja Korpa ({cartItems.length})</span>
          <span>{total} RSD</span>
        </button>
      </motion.div>
    )
  }

  return (
    <main className="customer-theme" style={{ minHeight: '100vh', background: 'var(--surface-0)', paddingBottom: '100px' }}>
      <header style={{ background: '#ffffff', padding: '1.5rem', position: 'sticky', top: 0, zIndex: 10, borderBottom: '1px solid var(--border)' }}>
        <div className="container flex justify-between items-center" style={{ maxWidth: 800 }}>
          <div>
            <h1 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#e74c3c' }}>Burger Republic (Demo)</h1>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Vreme dostave: ~35 min</div>
          </div>
          <button className="btn btn-ghost" onClick={() => router.push('/')}>Povratak na SaaS</button>
        </div>
      </header>

      <div className="container" style={{ maxWidth: 800, paddingTop: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '1rem', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
           <button 
             className={`btn ${activeCategory === 'all' ? 'btn-primary' : 'btn-secondary'}`} 
             style={{ borderRadius: '99px', whiteSpace: 'nowrap' }}
             onClick={() => setActiveCategory('all')}
           >
             Sve ponude
           </button>
           {categories.map(c => (
             <button 
               key={c.id} 
               className={`btn ${activeCategory === c.id || activeCategory === c.name ? 'btn-primary' : 'btn-secondary'}`} 
               style={{ borderRadius: '99px', whiteSpace: 'nowrap' }}
               onClick={() => setActiveCategory(c.id || c.name)}
             >
               {c.name}
             </button>
           ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <AnimatePresence>
            {filteredItems.map(item => (
              <MenuCard key={item.id} item={item} onAdd={() => addItem({ id: item.id, name: item.name, price: item.basePrice, quantity: 1 })} />
            ))}
          </AnimatePresence>
        </div>
      </div>
      <FloatingCart />
    </main>
  )
}

function MenuCard({ item, onAdd }: { item: any, onAdd: () => void }) {
  const isAvailable = item.available ?? item.isAvailable ?? true
  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      style={{
        background: '#ffffff',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '1rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        opacity: isAvailable ? 1 : 0.5,
      }}
    >
      <div>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>{item.name}</h3>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '0.5rem', maxWidth: '80%' }}>
          {item.description || 'Najbolji sastojci i jedinstven ukus.'}
        </p>
        <div style={{ fontWeight: 800 }}>{item.basePrice} RSD</div>
      </div>
      <div>
        {isAvailable ? (
          <button 
            onClick={onAdd}
            style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(231,76,60,0.1)', color: '#e74c3c', border: 'none', fontSize: '1.2rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            +
          </button>
        ) : (
          <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--brand-300)', padding: '0.2rem 0.5rem', border: '1px solid currentColor', borderRadius: '4px' }}>
            Nema
          </span>
        )}
      </div>
    </motion.div>
  )
}
