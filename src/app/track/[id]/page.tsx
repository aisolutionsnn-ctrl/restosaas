"use client"
import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { io } from 'socket.io-client'
import { motion } from 'framer-motion'

const LiveMap = dynamic(() => import('../../../components/LiveMap'), { ssr: false })
const API_BASE = 'http://localhost:4000/api'
const HEADERS = { 'x-tenant-slug': 'burger-republic', 'Content-Type': 'application/json' }

export default function OrderTrackingPage() {
  const { id } = useParams()
  const router = useRouter()
  const [order, setOrder] = useState<any>(null)
  const [couriers, setCouriers] = useState<any[]>([])
  
  const fetchOrder = async () => {
    try {
      const res = await fetch(`${API_BASE}/orders/${id}`, { headers: HEADERS })
      const data = await res.json()
      setOrder(data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchOrder()
    
    // Connect to customer websocket room
    const socket = io('http://localhost:4000/customer', {
      auth: { tenantId: 'burger-republic' }
    })
    
    // Join the order room
    socket.emit('customer:join_order', id)

    // Listen for status changes
    socket.on('order:status', (data: any) => {
      setOrder((prev: any) => ({ ...prev, status: data.status }))
    })

    // Listen for courier movement if on the way
    socket.on('courier:position', (pos: any) => {
      setCouriers([ { courierId: '1', lat: pos.lat, lng: pos.lng, orderId: id as string } ])
    })
    
    // Order delivered
    socket.on('order:delivered', () => {
      setOrder((prev: any) => ({ ...prev, status: 'DELIVERED' }))
    })

    return () => { socket.disconnect() }
  }, [id])

  if (!order) {
    return (
      <main className="customer-theme" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--surface-0)' }}>
        Učitavanje...
      </main>
    )
  }

  const statusMap: Record<string, { text: string, color: string, icon: string }> = {
    'PENDING':   { text: 'Na čekanju', color: '#f59e0b', icon: '⏳' },
    'CONFIRMED': { text: 'Prihvaćeno', color: '#3b82f6', icon: '👍' },
    'PREPARING': { text: 'Sprema se', color: '#f97316', icon: '🔥' },
    'READY':     { text: 'Spremno', color: '#10b981', icon: '✅' },
    'ON_THE_WAY':{ text: 'U dostavi', color: '#a855f7', icon: '🛵' },
    'DELIVERED': { text: 'Isporučeno', color: '#22c55e', icon: '🎉' },
    'CANCELLED': { text: 'Otkazano', color: '#ef4444', icon: '❌' },
  }

  const currentStatus = statusMap[order.status] || statusMap['PENDING']
  
  return (
    <main className="customer-theme" style={{ minHeight: '100vh', background: '#f8f9fa', paddingBottom: '2rem' }}>
       <header style={{ background: '#ffffff', padding: '1rem', borderBottom: '1px solid var(--border)' }}>
        <div className="container" style={{ maxWidth: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Praćenje Porudžbine</h1>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>#{order.orderNumber}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => router.push('/')}>Meni</button>
        </div>
      </header>

      <div className="container" style={{ maxWidth: 600, paddingTop: '2rem' }}>
        
        <motion.div 
           initial={{ scale: 0.9, opacity: 0 }}
           animate={{ scale: 1, opacity: 1 }}
           className="card" style={{ background: '#ffffff', textAlign: 'center', marginBottom: '2rem' }}>
           
           <div style={{ fontSize: '4rem', marginBottom: '0.5rem' }}>{currentStatus.icon}</div>
           <h2 style={{ color: currentStatus.color, marginBottom: '0.5rem' }}>{currentStatus.text}</h2>
           
           {order.status === 'PENDING' && <p>Restoran je upravo primio tvoj tiket i uskoro će ga prihvatiti.</p>}
           {order.status === 'PREPARING' && <p>Kuhinja uveliko sprema tvoje omiljeno jelo.</p>}
           {order.status === 'DELIVERED' && <p>Prijatno! Nadamo se da uživaš u hrani.</p>}
           
           {(order.status === 'ON_THE_WAY' || order.status === 'READY') && (
             <div style={{ marginTop: '1.5rem', borderTop: '1px solid #e2e8f0', paddingTop: '1.5rem' }}>
               <h4 style={{ marginBottom: '1rem', textAlign: 'left' }}>📍 GPS Uživo</h4>
               <LiveMap couriers={couriers} center={couriers.length > 0 ? [couriers[0].lat, couriers[0].lng] : [order.deliveryLat || 44.7866, order.deliveryLng || 20.4489]} />
             </div>
           )}
        </motion.div>

        <div className="card" style={{ background: '#ffffff' }}>
           <h3 style={{ marginBottom: '1rem' }}>Detalji ({order.totalAmount} RSD)</h3>
           {order.items.map((i: any) => (
             <div key={i.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
               <span>{i.quantity}x {i.menuItem.name}</span>
             </div>
           ))}
           <hr style={{ margin: '1rem 0', borderColor: '#e2e8f0' }} />
           <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Adresa: {order.deliveryAddress || 'Lično preuzimanje'}</p>
        </div>

      </div>
    </main>
  )
}
