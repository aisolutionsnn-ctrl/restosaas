"use client"
import { useState, useEffect, useRef } from 'react'

type Ticket = {
  id: string
  orderNumber: number
  type: string
  customerName: string
  items: TicketItem[]
  status: 'CONFIRMED' | 'PREPARING' | 'READY'
  station: string
  createdAt: Date
}

type TicketItem = {
  id: string
  qty: number
  name: string
  modifiers: string[]
  status: 'PENDING' | 'PREPARING' | 'READY'
}

const STATIONS = ['Sve', 'Roštilj', 'Bar', 'Hladna kuhinja']

const INITIAL_TICKETS: Ticket[] = [
  {
    id: '1', orderNumber: 2847, type: 'DELIVERY', customerName: 'Nikola P.', station: 'Roštilj',
    status: 'PREPARING', createdAt: new Date(Date.now() - 7 * 60000),
    items: [
      { id: '1a', qty: 2, name: 'Burger Deluxe', modifiers: ['Bez krastavca', 'Ekstra sos'], status: 'PREPARING' },
      { id: '1b', qty: 1, name: 'Double Smash',  modifiers: ['Medium'],                    status: 'PENDING' },
    ],
  },
  {
    id: '2', orderNumber: 2846, type: 'PICKUP', customerName: 'Milica T.', station: 'Bar',
    status: 'CONFIRMED', createdAt: new Date(Date.now() - 3 * 60000),
    items: [
      { id: '2a', qty: 2, name: 'Milkshake Vanilla', modifiers: [], status: 'PENDING' },
      { id: '2b', qty: 1, name: 'Lemonade',           modifiers: ['Bez leda'], status: 'PENDING' },
    ],
  },
  {
    id: '3', orderNumber: 2845, type: 'DINE_IN', customerName: 'Sto 7', station: 'Roštilj',
    status: 'PREPARING', createdAt: new Date(Date.now() - 12 * 60000),
    items: [
      { id: '3a', qty: 3, name: 'Crispy Chicken',   modifiers: ['Spicy'], status: 'PREPARING' },
      { id: '3b', qty: 2, name: 'Sweet Potato Fries', modifiers: [],     status: 'PREPARING' },
    ],
  },
  {
    id: '4', orderNumber: 2844, type: 'DELIVERY', customerName: 'Ana J.', station: 'Hladna kuhinja',
    status: 'READY', createdAt: new Date(Date.now() - 18 * 60000),
    items: [
      { id: '4a', qty: 1, name: 'Caesar Salad', modifiers: ['Bez anchovija'], status: 'READY' },
    ],
  },
]

export default function KdsPage() {
  const [tickets, setTickets] = useState<Ticket[]>(INITIAL_TICKETS)
  const [activeStation, setActiveStation] = useState('Sve')
  const [now, setNow] = useState(new Date())
  const [ttsEnabled, setTtsEnabled] = useState(false)
  const synthRef = useRef<SpeechSynthesis | null>(null)

  useEffect(() => {
    synthRef.current = typeof window !== 'undefined' ? window.speechSynthesis : null

    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  // New ticket simulation
  useEffect(() => {
    const interval = setInterval(() => {
      if (Math.random() > 0.7) {
        const newTicket: Ticket = {
          id: Date.now().toString(),
          orderNumber: 2848 + Math.floor(Math.random() * 100),
          type: ['DELIVERY', 'PICKUP', 'DINE_IN'][Math.floor(Math.random() * 3)],
          customerName: ['Stefan M.', 'Jovana K.', 'Petar B.', 'Nikola R.'][Math.floor(Math.random() * 4)],
          station: ['Roštilj', 'Bar', 'Hladna kuhinja'][Math.floor(Math.random() * 3)],
          status: 'CONFIRMED',
          createdAt: new Date(),
          items: [
            { id: `${Date.now()}-1`, qty: 1, name: 'Burger Deluxe', modifiers: [], status: 'PENDING' },
          ],
        }
        setTickets(prev => [newTicket, ...prev])

        // TTS announcement
        if (ttsEnabled && synthRef.current) {
          const utterance = new SpeechSynthesisUtterance(
            `Nova narudžbina broj ${newTicket.orderNumber}. ${newTicket.items[0].name}.`
          )
          utterance.lang = 'sr-RS'
          utterance.rate = 0.9
          synthRef.current.speak(utterance)
        }
      }
    }, 15000)
    return () => clearInterval(interval)
  }, [ttsEnabled])

  function getElapsed(createdAt: Date): number {
    return Math.floor((now.getTime() - createdAt.getTime()) / 1000)
  }

  function formatElapsed(secs: number): string {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  function getTimerColor(secs: number): string {
    if (secs < 300) return '#4ade80'
    if (secs < 600) return '#fbbf24'
    return '#ef4444'
  }

  function bumpTicket(ticketId: string) {
    setTickets(prev => prev.map(t => {
      if (t.id !== ticketId) return t
      const nextStatus = t.status === 'CONFIRMED' ? 'PREPARING' : 'READY'
      return { ...t, status: nextStatus as Ticket['status'] }
    }))
  }

  function markItemReady(ticketId: string, itemId: string) {
    setTickets(prev => prev.map(t => {
      if (t.id !== ticketId) return t
      const updatedItems = t.items.map(i => i.id === itemId ? { ...i, status: 'READY' as const } : i)
      const allReady = updatedItems.every(i => i.status === 'READY')
      return { ...t, items: updatedItems, status: allReady ? 'READY' : t.status }
    }))
  }

  function removeTicket(ticketId: string) {
    setTickets(prev => prev.filter(t => t.id !== ticketId))
  }

  const filtered = activeStation === 'Sve'
    ? tickets
    : tickets.filter(t => t.station === activeStation)

  const statusColors: Record<string, string> = {
    CONFIRMED: '#60a5fa', PREPARING: '#fb923c', READY: '#4ade80',
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--surface-0)', fontFamily: "inherit" }}>

      {/* ─── KDS Header ──────────────────────── */}
      <header style={{
        background: 'var(--surface-1)',
        borderBottom: '1px solid var(--border)',
        padding: '0 1.5rem',
        height: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 50,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ fontWeight: 800, fontSize: '1.125rem', letterSpacing: '-0.03em' }}>
            🍳 KDS — <span style={{ color: 'var(--brand-300)' }}>Burger Republic</span>
          </div>
          <div style={{ display: 'flex', gap: '0.25rem' }}>
            {STATIONS.map(s => (
              <button
                key={s}
                onClick={() => setActiveStation(s)}
                style={{
                  padding: '0.375rem 0.875rem', borderRadius: 99,
                  border: '1px solid',
                  borderColor: activeStation === s ? 'rgba(231,76,60,0.5)' : 'var(--border)',
                  background: activeStation === s ? 'rgba(231,76,60,0.1)' : 'transparent',
                  color: activeStation === s ? 'var(--brand-300)' : 'var(--text-muted)',
                  fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer',
                  transition: 'all 0.2s',
                }}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '1rem', color: 'var(--text-muted)' }}>
            {now.toLocaleTimeString('sr-RS')}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>TTS</span>
            <button
              onClick={() => setTtsEnabled(!ttsEnabled)}
              style={{
                width: 44, height: 24, borderRadius: 12, cursor: 'pointer',
                background: ttsEnabled ? 'var(--brand-400)' : 'var(--surface-4)',
                border: 'none', position: 'relative', transition: 'background 0.2s',
              }}
            >
              <div style={{
                position: 'absolute', top: 3,
                left: ttsEnabled ? 23 : 3,
                width: 18, height: 18, borderRadius: '50%',
                background: '#fff', transition: 'left 0.2s',
              }} />
            </button>
          </div>
          <div style={{
            padding: '0.25rem 0.75rem', borderRadius: 99,
            background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.2)',
            fontSize: '0.8125rem', color: '#4ade80', fontWeight: 600,
            display: 'flex', alignItems: 'center', gap: '0.375rem',
          }}>
            <span className="status-dot online" style={{ width: 6, height: 6 }} />
            {filtered.length} tiketa
          </div>
        </div>
      </header>

      {/* ─── Ticket Grid ─────────────────────── */}
      <div style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem', alignItems: 'start' }}>
        {filtered.length === 0 && (
          <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
            <div className="empty-icon">🍳</div>
            <div className="empty-title">Nema tiketa za {activeStation}</div>
            <div className="empty-subtitle">Čekamo narudžbine...</div>
          </div>
        )}

        {filtered.map(ticket => {
          const elapsed = getElapsed(ticket.createdAt)
          const timerColor = getTimerColor(elapsed)
          const allReady = ticket.items.every(i => i.status === 'READY')

          return (
            <div
              key={ticket.id}
              className="kds-ticket"
              style={{
                borderColor: ticket.status === 'READY' ? 'rgba(74,222,128,0.4)' : 'var(--border)',
                boxShadow: ticket.status === 'READY' ? '0 0 20px rgba(74,222,128,0.1)' : 'none',
                transition: 'all 0.5s ease',
                animation: elapsed < 5 ? 'slideUp 0.3s ease' : 'none',
              }}
            >
              {/* Header */}
              <div className="kds-ticket-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="kds-ticket-number">#{ticket.orderNumber}</span>
                    <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: 99,
                      background: `${statusColors[ticket.status]}20`,
                      color: statusColors[ticket.status], fontWeight: 700 }}>
                      {ticket.status === 'CONFIRMED' ? 'POTVRĐENA' : ticket.status === 'PREPARING' ? 'U PRIPREMI' : 'GOTOVA'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2, display: 'flex', gap: '0.5rem' }}>
                    <span>
                      {ticket.type === 'DELIVERY' ? '🛵' : ticket.type === 'PICKUP' ? '🏃' : '🍽️'}
                    </span>
                    <span>{ticket.customerName}</span>
                    <span>•</span>
                    <span style={{ color: 'var(--brand-300)', fontWeight: 600 }}>{ticket.station}</span>
                  </div>
                </div>
                <div style={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '1.25rem', fontWeight: 700, color: timerColor,
                  textShadow: `0 0 10px ${timerColor}40`,
                }}>
                  {formatElapsed(elapsed)}
                </div>
              </div>

              {/* Items */}
              {ticket.items.map(item => (
                <div key={item.id} className="kds-item" style={{
                  background: item.status === 'READY' ? 'rgba(74,222,128,0.05)' : 'transparent',
                }}>
                  <div className="kds-item-qty">{item.qty}</div>
                  <div style={{ flex: 1 }}>
                    <div className="kds-item-name" style={{
                      textDecoration: item.status === 'READY' ? 'line-through' : 'none',
                      color: item.status === 'READY' ? 'var(--text-muted)' : 'var(--text-primary)',
                    }}>{item.name}</div>
                    {item.modifiers.length > 0 && (
                      <div className="kds-item-mods">{item.modifiers.join(' • ')}</div>
                    )}
                  </div>
                  <button
                    onClick={() => markItemReady(ticket.id, item.id)}
                    disabled={item.status === 'READY'}
                    style={{
                      width: 32, height: 32, borderRadius: 99,
                      background: item.status === 'READY' ? 'rgba(74,222,128,0.2)' : 'var(--surface-4)',
                      border: 'none', cursor: item.status === 'READY' ? 'default' : 'pointer',
                      color: item.status === 'READY' ? '#4ade80' : 'var(--text-muted)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1rem', transition: 'all 0.2s', flexShrink: 0,
                    }}
                  >✓</button>
                </div>
              ))}

              {/* Actions */}
              <div style={{ padding: '0.75rem 1rem', display: 'flex', gap: '0.5rem' }}>
                {ticket.status !== 'READY' ? (
                  <button
                    onClick={() => bumpTicket(ticket.id)}
                    className="btn btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                  >
                    {ticket.status === 'CONFIRMED' ? '▶ Počni' : '✓ Gotovo'}
                  </button>
                ) : (
                  <button
                    onClick={() => removeTicket(ticket.id)}
                    style={{
                      flex: 1, padding: '0.625rem', borderRadius: 'var(--radius-md)',
                      background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.3)',
                      color: '#4ade80', fontWeight: 700, cursor: 'pointer', fontSize: '0.875rem',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    }}
                  >
                    🔔 Naručen — Bump
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
