"use client"
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useCart } from '../../components/CartProvider'

const API_BASE = 'http://localhost:4000/api'
const HEADERS = { 'x-tenant-slug': 'burger-republic', 'Content-Type': 'application/json' }

export default function CheckoutPage() {
  const router = useRouter()
  const { items, total, clearCart } = useCart()
  const [loading, setLoading] = useState(false)
  
  if (items.length === 0) {
    return (
      <main className="customer-theme" style={{ minHeight: '100vh', background: 'var(--surface-0)', padding: '2rem', textAlign: 'center' }}>
        <h2>Korpa je prazna</h2>
        <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={() => router.push('/')}>Nazad na Meni</button>
      </main>
    )
  }

  const submitOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData(e.currentTarget)
    
    // Convert form data format to API payload
    const payload = {
      type: formData.get('type'),
      guestName: formData.get('guestName'),
      guestPhone: formData.get('guestPhone'),
      deliveryAddress: formData.get('type') === 'DELIVERY' ? formData.get('deliveryAddress') : null,
      notes: formData.get('notes'),
      paymentMethod: 'CASH', // Hardcoded cash on delivery right now
      // Mocked GPS location for customer (Belgrade center)
      deliveryLat: formData.get('type') === 'DELIVERY' ? 44.7866 : null,
      deliveryLng: formData.get('type') === 'DELIVERY' ? 20.4489 : null,
      items: items.map(i => ({ menuItemId: i.id, quantity: i.quantity }))
    }

    try {
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify(payload)
      })
      const contentType = res.headers.get('content-type')
      const order = contentType?.includes('application/json') ? await res.json() : null
      
      if (!res.ok) throw new Error(order?.error || `Greška: ${res.status}`)
      if (!order) throw new Error('Nepoznata greška servera (Non-JSON)')

      clearCart()
      router.push(`/track/${order.id}`)
    } catch (err) {
      alert('Došlo je do greške prilikom naručivanja.')
      setLoading(false)
    }
  }

  return (
    <main className="customer-theme" style={{ minHeight: '100vh', background: '#f8f9fa', paddingBottom: '2rem' }}>
      <header style={{ background: '#ffffff', padding: '1rem', position: 'sticky', top: 0, zIndex: 10, borderBottom: '1px solid var(--border)' }}>
        <div className="container flex items-center gap-2" style={{ maxWidth: 800 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => router.push('/')}>← Meni</button>
          <h1 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Završetak Kupovine</h1>
        </div>
      </header>

      <div className="container" style={{ maxWidth: 600, paddingTop: '1.5rem' }}>
        
        {/* Korpa Pregled */}
        <div className="card" style={{ marginBottom: '1.5rem', background: '#ffffff' }}>
          <h3 style={{ marginBottom: '1rem' }}>Tvoja Korpa</h3>
          {items.map(i => (
            <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', borderBottom: '1px dashed #e9ecef', paddingBottom: '0.5rem' }}>
              <span>{i.quantity}x {i.name}</span>
              <span style={{ fontWeight: 600 }}>{i.price * i.quantity} RSD</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', fontSize: '1.2rem' }}>
             <strong>Ukupno:</strong>
             <strong style={{ color: 'var(--brand-400)' }}>{total} RSD</strong>
          </div>
        </div>

        {/* Forma */}
        <form onSubmit={submitOrder} className="card" style={{ background: '#ffffff' }}>
          <h3 style={{ marginBottom: '1rem' }}>Podaci za Dostavu</h3>
          
          <div className="form-group mb-4">
             <label className="label">Način preuzimanja</label>
             <select name="type" className="input" required>
               <option value="DELIVERY">Dostava na adresu</option>
               <option value="PICKUP">Preuzimanje u restoranu</option>
             </select>
          </div>

          <div className="form-group mb-4">
             <label className="label">Ime Prezime</label>
             <input name="guestName" className="input" placeholder="Tvoje Ime" required />
          </div>

          <div className="form-group mb-4">
             <label className="label">Broj Telefona</label>
             <input name="guestPhone" type="tel" className="input" placeholder="06X..." required />
          </div>

          <div className="form-group mb-4">
             <label className="label">Adresa i sprat</label>
             <input name="deliveryAddress" className="input" placeholder="Ulica i broj, sprat, stan..." />
          </div>

          <div className="form-group mb-6">
             <label className="label">Napomena za restorana</label>
             <textarea name="notes" className="input" placeholder="Bez luka..." rows={2}></textarea>
          </div>

          <button 
             type="submit" 
             className="btn btn-primary w-full text-lg" 
             style={{ padding: '1rem' }}
             disabled={loading}
          >
             {loading ? 'Slanje...' : `Naruči za ${total} RSD`}
          </button>
        </form>
      </div>
    </main>
  )
}
