"use client"
import { useState, useEffect } from 'react'
import { io } from 'socket.io-client'
import dynamic from 'next/dynamic'

const LiveMap = dynamic(() => import('../../components/LiveMap'), { ssr: false })

// ─── Types ────────────────────────────────────
type View = 'dashboard' | 'orders' | 'menu' | 'inventory' | 'promotions' | 
            'staff' | 'customers' | 'delivery' | 'analytics' | 'settings' | 'webhooks' | 'kds'

const API_BASE = 'http://localhost:4000/api'

// Helper for safe JSON parsing
function safeJSONParse(val: any, fallback: any = null) {
  if (!val || val === 'undefined') return fallback
  try { return JSON.parse(val) } catch { return fallback }
}

// Helper for robust API calls
async function apiFetch(url: string, options: any = {}) {
  const res = await fetch(url, options)
  const contentType = res.headers.get('content-type')
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      localStorage.clear(); window.location.href = '/login'
    }
    if (contentType?.includes('application/json')) {
      const err = await res.json()
      throw new Error(err.error || `Server Error: ${res.status}`)
    }
    throw new Error(`Server Error: ${res.status} (${res.statusText})`)
  }
  if (!contentType?.includes('application/json')) {
    throw new Error('Server returned non-JSON response. Check API port or host.')
  }
  return res.json()
}

// ─── Main Admin Component ─────────────────────
export default function AdminPage() {
  const [view, setView] = useState<View>('dashboard')
  const [tenant, setTenant] = useState<any>(null)
  const [tenants, setTenants] = useState<any[]>([])
  const [isNewTenantModal, setIsNewTenantModal] = useState(false)

  useEffect(() => {
    // 0. Ensure user is logged in
    const token = localStorage.getItem('accessToken')
    if (!token) { window.location.href = '/login'; return }

    // 1. Resolve current tenant from URL
    const host = window.location.hostname
    const slug = host.split('.')[0]
    
    // 2. Load all user's tenants for the switcher
    const storedTenants = localStorage.getItem('tenants')
    const parsedTenants = safeJSONParse(storedTenants, [])
    setTenants(parsedTenants)

    // 3. Resolve current active tenant
    const current = parsedTenants.find((t: any) => t.slug === slug)
    if (current) setTenant(current)
    else {
      // Fallback: try storage or use URI slug
      const stored = safeJSONParse(localStorage.getItem('currentTenant'))
      if (stored?.slug === slug) setTenant(stored)
      else if (slug && slug !== 'localhost') setTenant({ slug, name: slug.toUpperCase() })
      else if (parsedTenants.length > 0) setTenant(parsedTenants[0])
    }
  }, [])

  const headers = { 
    'x-tenant-slug': tenant?.slug || '', 
    'Content-Type': 'application/json',
    'Authorization': typeof window !== 'undefined' ? `Bearer ${localStorage.getItem('accessToken')}` : ''
  }


  const handleCreateTenant = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    const user = safeJSONParse(localStorage.getItem('user'), {})
    const res = await fetch(`http://localhost:4000/api/auth/register-owner`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...data,
        name: user.name,
        email: user.email,
        password: 'dummy-password-for-sync'
      })
    })
    if (res.ok) {
      const result = await res.json()
      const newTenants = [...tenants, result.tenant]
      setTenants(newTenants)
      localStorage.setItem('tenants', JSON.stringify(newTenants))
      setIsNewTenantModal(false)
      window.location.href = `http://${result.tenant.slug}.localhost:3000/admin`
    } else {
      const err = await res.json().catch(() => ({ error: 'Greška pri kreiranju restorana' }))
      alert(err.error)
    }
  }

  if (!tenant) return <div style={{ padding: '2rem' }}>Inicijalizacija sistema...</div>

  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-mark">🍽️</div>
          <div className="logo-text">Resto<span>SaaS</span></div>
        </div>
        
        {/* TENANT SWITCHER */}
        <div style={{ padding: '0 1rem 1rem', borderBottom: '1px solid var(--border)', marginBottom: '1rem' }}>
          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '0.5rem' }}>Aktivni Restoran</label>
          <select 
            value={tenant.slug} 
            onChange={(e) => window.location.href = `http://${e.target.value}.localhost:3000/admin`}
            style={{ width: '100%', padding: '0.5rem', borderRadius: '8px', background: 'var(--surface-1)', border: '1px solid var(--border)', color: 'var(--text-main)', fontSize: '0.9rem' }}
          >
            {tenants.map(t => <option key={t.id} value={t.slug}>{t.name}</option>)}
          </select>
          <button 
            onClick={() => setIsNewTenantModal(true)}
            style={{ width: '100%', marginTop: '0.5rem', padding: '0.4rem', fontSize: '0.75rem', background: 'none', border: '1px dashed var(--brand-500)', color: 'var(--brand-500)', borderRadius: '6px', cursor: 'pointer' }}
          >
            + Dodaj novi restoran
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Glavni</div>
          <NavItem id="dashboard" icon="📊" label="Izveštaji" current={view} set={setView} />
          <NavItem id="orders" icon="📦" label="Narudžbine" current={view} set={setView} />
          <NavItem id="kds" icon="🍳" label="KDS Monitor" current={view} set={setView} />
          
          <div className="nav-section-label">Meni & Logistika</div>
          <NavItem id="menu" icon="🍔" label="Meni & Artikli" current={view} set={setView} />
          <NavItem id="inventory" icon="📋" label="Zalihe" current={view} set={setView} />
          <NavItem id="promotions" icon="🎁" label="Promocije" current={view} set={setView} />
          
          <div className="nav-section-label">Ljudstvo</div>
          <NavItem id="staff" icon="👥" label="Osoblje" current={view} set={setView} />
          <NavItem id="customers" icon="👤" label="Kupci" current={view} set={setView} />
          
          <div className="nav-section-label">Sistem</div>
          <NavItem id="delivery" icon="🛵" label="Dostava" current={view} set={setView} />
          <NavItem id="webhooks" icon="🔗" label="Integracije" current={view} set={setView} />
          <NavItem id="settings" icon="⚙️" label="Podešavanja" current={view} set={setView} />
          <div style={{ padding: '0.5rem 1rem', marginTop: '2rem' }}>
            <button className="btn btn-sm btn-ghost w-full" style={{ fontSize: '0.7rem', opacity: 0.5 }} onClick={() => { localStorage.clear(); window.location.reload(); }}>
              🗑️ Resetuj Sesiju
            </button>
          </div>
        </nav>
      </aside>

      <main className="main-content">
        {view === 'dashboard'  && <AnalyticsView headers={headers} />}
        {view === 'orders'     && <OrdersView headers={headers} />}
        {view === 'kds'        && <KdsMonitorView headers={headers} />}
        {view === 'menu'       && <FullMenuView headers={headers} />}
        {view === 'inventory'  && <InventoryView headers={headers} />}
        {view === 'promotions' && <PromotionsView headers={headers} />}
        {view === 'staff'      && <StaffView headers={headers} />}
        {view === 'customers'  && <CustomersView headers={headers} />}
        {view === 'delivery'   && <DeliveryView headers={headers} />}
        {view === 'webhooks'   && <WebhooksView headers={headers} />}
        {view === 'settings'   && <SettingsView headers={headers} />}
      </main>

      {isNewTenantModal && (
        <div className="modal-backdrop"><div className="modal" style={{ maxWidth: '400px' }}>
          <form onSubmit={handleCreateTenant}>
            <div className="modal-header"><h3>Novi Restoran</h3></div>
            <div className="modal-body">
              <div className="form-group"><label>Naziv</label><input name="restaurantName" className="input" placeholder="Npr. Pasta House" required /></div>
              <div className="form-group"><label>URL Slug</label><input name="restaurantSlug" className="input" placeholder="pasta-house" required /></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setIsNewTenantModal(false)}>Otkaži</button>
              <button type="submit" className="btn btn-primary">Kreiraj</button>
            </div>
          </form>
        </div></div>
      )}
    </div>
  )
}

function NavItem({ id, icon, label, current, set }: any) {
  return (
    <button className={`nav-item ${current === id ? 'active' : ''}`} onClick={() => set(id)}>
      <span className="nav-icon">{icon}</span> {label}
    </button>
  )
}

// ─── 0. ANALYTICS VIEW ────────────────────────
function AnalyticsView({ headers }: any) {
  const [stats, setStats] = useState<any>(null)
  useEffect(() => {
    apiFetch(`${API_BASE}/analytics?range=7`, { headers }).then(setStats).catch(console.error)
  }, [headers])

  if (!stats) return <div className="page-body">Učitavanje analitike...</div>

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Poslovni Izveštaji</h2></div>
      <div className="grid-3" style={{ marginBottom: '2rem' }}>
        <div className="card"><h3>Ukupan Prihod (7 dana)</h3><p style={{fontSize: '2rem', fontWeight: 800}}>{stats.totalRevenue || 0} RSD</p></div>
        <div className="card"><h3>Broj Narudžbina</h3><p style={{fontSize: '2rem', fontWeight: 800}}>{stats.totalOrders || 0}</p></div>
        <div className="card"><h3>Prosečna Korpa</h3><p style={{fontSize: '2rem', fontWeight: 800}}>{Math.round(stats.averageOrder || 0)} RSD</p></div>
      </div>
    </div>
  )
}

// ─── 1. FULL MENU & CATEGORIES ────────────────
function FullMenuView({ headers }: any) {
  const [items, setItems] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [isItemModal, setIsItemModal] = useState(false)
  const [isCatModal, setIsCatModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const load = async () => {
    try {
      const [iData, cData] = await Promise.all([ 
        apiFetch(`${API_BASE}/menu/items`, { headers }), 
        apiFetch(`${API_BASE}/menu/categories`, { headers }) 
      ])
      setItems(Array.isArray(iData) ? iData : [])
      setCategories(Array.isArray(cData) ? cData : [])
    } catch { setItems([]); setCategories([]); }
  }
  useEffect(() => { load() }, [headers])

  const saveCat = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    try {
      await apiFetch(`${API_BASE}/menu/categories`, { method: 'POST', headers, body: JSON.stringify(data) })
      setIsCatModal(false); load()
    } catch (err: any) {
      alert(`Greška: ${err.message}`)
    }
  }

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Meni & Artikli</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setIsCatModal(true)}>+ Nova Kategorija</button>
          <button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setIsItemModal(true); }}>+ Novi Artikal</button>
        </div>
      </div>
      <div className="grid-3">
        {items.map(item => (
          <div key={item.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <strong>{item.name}</strong><span className="badge badge-success">{item.basePrice} RSD</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>Kat: {item.category || item.categoryId}</div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(item); setIsItemModal(true); }}>Izmeni</button>
              <button className="btn btn-sm btn-danger" onClick={async () => { 
                if(confirm('Obriši?')) { 
                  try {
                    await apiFetch(`${API_BASE}/menu/items/${item.id}`, { method: 'DELETE', headers })
                    load()
                  } catch (e: any) { alert(e.message) }
                } 
              }}>Briši</button>
            </div>
          </div>
        ))}
      </div>
      {isItemModal && <MenuFormModal headers={headers} categories={categories} initialData={editing} onClose={() => { setIsItemModal(false); setEditing(null); }} onSave={load} />}
      {isCatModal && (
        <div className="modal-backdrop"><div className="modal"><form onSubmit={saveCat}>
          <div className="modal-header"><h3>Nova Kategorija</h3></div>
          <div className="modal-body"><div className="form-group"><label>Naziv kategorije</label><input name="name" className="input" required /></div></div>
          <div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={() => setIsCatModal(false)}>Otkaži</button><button type="submit" className="btn btn-primary">Kreiraj</button></div>
        </form></div></div>
      )}
    </div>
  )
}

function MenuFormModal({ headers, categories, initialData, onClose, onSave }: any) {
  const [tab, setTab] = useState<'info' | 'recipe'>('info')
  const [recipeItems, setRecipeItems] = useState<any[]>([])
  const [allIngredients, setAllIngredients] = useState<any[]>([])
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    basePrice: initialData?.basePrice || 0,
    categoryId: initialData?.categoryId || (categories[0]?.id || ''),
    description: initialData?.description || ''
  })

  useEffect(() => {
    if (initialData) { loadRecipe(); loadAllIngredients(); }
  }, [initialData])

  const loadRecipe = () => { fetch(`${API_BASE}/menu/items/${initialData.id}/ingredients`, { headers }).then(r => r.json()).then(data => setRecipeItems(Array.isArray(data) ? data : [])) }
  const loadAllIngredients = () => { fetch(`${API_BASE}/inventory`, { headers }).then(r => r.json()).then(data => setAllIngredients(Array.isArray(data) ? data : [])) }

  const saveIngredient = async (e: any) => {
    e.preventDefault()
    const ing = Object.fromEntries(new FormData(e.target))
    try {
      await apiFetch(`${API_BASE}/menu/items/${initialData.id}/ingredients`, {
        method: 'POST', headers, body: JSON.stringify({ ingredientId: ing.ingredientId, quantity: parseFloat(ing.qty as string) })
      })
      loadRecipe()
    } catch (e: any) { alert(e.message) }
  }

  const handleSubmit = async (e: any) => {
    e.preventDefault()
    try {
      const method = initialData ? 'PATCH' : 'POST'
      await apiFetch(initialData ? `${API_BASE}/menu/items/${initialData.id}` : `${API_BASE}/menu/items`, {
        method, headers, body: JSON.stringify(formData)
      })
      onSave(); onClose()
    } catch (e: any) { alert(e.message) }
  }

  return (
    <div className="modal-backdrop"><div className="modal" style={{ maxWidth: '600px' }}>
      <div className="modal-header"><div style={{ display: 'flex', gap: '1rem' }}><button className={`btn ${tab === 'info' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('info')}>Osnovno</button>{initialData && <button className={`btn ${tab === 'recipe' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('recipe')}>Receptura</button>}</div></div>
      {tab === 'info' ? (
        <form onSubmit={handleSubmit}><div className="modal-body">
          <div className="form-group"><label>Naziv</label><input className="input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} /></div>
          <div className="form-group"><label>Cena (RSD)</label><input type="number" className="input" value={formData.basePrice} onChange={e => setFormData({...formData, basePrice: parseFloat(e.target.value)})} /></div>
          <div className="form-group"><label>Kategorija</label><select className="input" value={formData.categoryId} onChange={e => setFormData({...formData, categoryId: e.target.value})}>{categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        </div><div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={onClose}>Zatvori</button><button type="submit" className="btn btn-primary">Sačuvaj</button></div></form>
      ) : (
        <div className="modal-body"><h4>Receptura:</h4>
          {recipeItems.map(ri => (<div key={ri.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem', borderBottom: '1px solid var(--border)' }}><span>{ri.ingredient?.name}</span><span><strong>{ri.quantity}</strong></span></div>))}
          <form onSubmit={saveIngredient} style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}><select name="ingredientId" className="input" style={{ flex: 2 }}>{allIngredients.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select><input name="qty" type="number" step="0.001" placeholder="Kol." className="input" style={{ flex: 1 }} /><button type="submit" className="btn btn-primary">Dodaj</button></form>
          <div className="modal-footer" style={{ padding: '1rem 0 0 0' }}><button className="btn btn-ghost w-full" onClick={onClose}>Zatvori</button></div>
        </div>
      )}
    </div></div>
  )
}

// ─── 2. INVENTORY VIEW ────────────────────────
function InventoryView({ headers }: any) {
  const [ingredients, setIngredients] = useState<any[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const load = () => apiFetch(`${API_BASE}/inventory`, { headers }).then(data => setIngredients(Array.isArray(data) ? data : []))
  useEffect(() => { load() }, [headers])

  const save = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target)) as Record<string, any>
    data.stockQuantity = parseFloat(data.stockQuantity as string)
    data.minThreshold = parseFloat(data.minThreshold as string)
    try {
      await apiFetch(editing ? `${API_BASE}/inventory/${editing.id}` : `${API_BASE}/inventory`, {
        method: editing ? 'PATCH' : 'POST', headers, body: JSON.stringify(data)
      })
      setIsOpen(false); load()
    } catch (err: any) {
      alert(`Greška: ${err.message}`)
    }
  }

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Zalihe i Magacin</h2><button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setIsOpen(true); }}>+ Dodaj Sastojak</button></div>
      <div className="table-wrapper">
        <table>
          <thead><tr><th>Naziv</th><th>Količina</th><th>Min. Prag</th><th>Status</th><th>Akcije</th></tr></thead>
          <tbody>{ingredients.map(ing => (
            <tr key={ing.id}>
              <td>{ing.name}</td>
              <td>{ing.stockQuantity} {ing.unit}</td>
              <td>{ing.minThreshold} {ing.unit}</td>
              <td>{ing.stockQuantity <= ing.minThreshold ? '⚠️ Niska Zaliha' : 'OK'}</td>
              <td><button className="btn btn-sm btn-ghost" onClick={() => { setEditing(ing); setIsOpen(true); }}>Izmeni</button><button className="btn btn-sm btn-danger" onClick={async () => { 
                if(confirm('Obriši?')) {
                  try {
                    await apiFetch(`${API_BASE}/inventory/${ing.id}`, { method: 'DELETE', headers })
                    load()
                  } catch (e: any) { alert(e.message) }
                }
              }}>Briši</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {isOpen && (
        <div className="modal-backdrop"><div className="modal"><form onSubmit={save}>
          <div className="modal-header"><h3>Sastojak</h3></div>
          <div className="modal-body">
            <div className="form-group"><label>Naziv</label><input name="name" className="input" defaultValue={editing?.name} required /></div>
            <div className="grid-2">
              <div className="form-group"><label>Količina</label><input name="stockQuantity" type="number" step="0.01" className="input" defaultValue={editing?.stockQuantity} required /></div>
              <div className="form-group"><label>Jedinica Mere</label><input name="unit" className="input" defaultValue={editing?.unit} placeholder="kg, L, kom" required /></div>
            </div>
            <div className="form-group"><label>Min. Prag Alarm</label><input name="minThreshold" type="number" step="0.01" className="input" defaultValue={editing?.minThreshold} required /></div>
          </div>
          <div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Otkaži</button><button type="submit" className="btn btn-primary">Sačuvaj</button></div>
        </form></div></div>
      )}
    </div>
  )
}

// ─── 3. PROMOTIONS VIEW ───────────────────────
function PromotionsView({ headers }: any) {
  const [promos, setPromos] = useState<any[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const load = () => apiFetch(`${API_BASE}/promotions`, { headers }).then(data => setPromos(Array.isArray(data) ? data : []))
  useEffect(() => { load() }, [headers])

  const save = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target)) as Record<string, any>
    data.discountPct = parseFloat(data.discountPct as string)
    try {
      await apiFetch(editing ? `${API_BASE}/promotions/${editing.id}` : `${API_BASE}/promotions`, {
        method: editing ? 'PATCH' : 'POST', headers, body: JSON.stringify(data)
      })
      setIsOpen(false); load()
    } catch (err: any) {
      alert(`Greška: ${err.message}`)
    }
  }

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Promocije</h2><button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setIsOpen(true); }}>+ Dodaj Promociju</button></div>
      <div className="table-wrapper">
        <table>
          <thead><tr><th>Naziv</th><th>Kod Kupona</th><th>Tip Popusta</th><th>Akcije</th></tr></thead>
          <tbody>{promos.map(p => (
            <tr key={p.id}>
              <td>{p.name}</td><td>{p.code}</td><td>{p.type} ({p.discountPct || p.discountAmt})</td>
              <td><button className="btn btn-sm btn-ghost" onClick={() => { setEditing(p); setIsOpen(true); }}>Izmeni</button><button className="btn btn-sm btn-danger" onClick={async () => { 
                if(confirm('Obriši?')) {
                  try {
                    await apiFetch(`${API_BASE}/promotions/${p.id}`, { method: 'DELETE', headers })
                    load()
                  } catch (e: any) { alert(e.message) }
                }
              }}>Briši</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {isOpen && (
        <div className="modal-backdrop"><div className="modal"><form onSubmit={save}>
          <div className="modal-header"><h3>Promocija</h3></div>
          <div className="modal-body">
            <div className="form-group"><label>Naziv Akcije</label><input name="name" className="input" defaultValue={editing?.name} required /></div>
            <div className="form-group"><label>Kupon Kod</label><input name="code" className="input" defaultValue={editing?.code} required /></div>
            <div className="grid-2">
              <div className="form-group"><label>Tip</label><select name="type" className="input" defaultValue={editing?.type}><option value="PERCENTAGE">Procenat (%)</option><option value="FIXED_AMOUNT">Fiksni Iznos</option></select></div>
              <div className="form-group"><label>Vrednost popusta</label><input name="discountPct" type="number" className="input" defaultValue={editing?.discountPct || editing?.discountAmt} required /></div>
            </div>
            <div className="form-group"><label>Min. Iznos Narudžbine</label><input name="minOrderAmt" type="number" className="input" defaultValue={editing?.minOrderAmt} /></div>
          </div>
          <div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Otkaži</button><button type="submit" className="btn btn-primary">Sačuvaj</button></div>
        </form></div></div>
      )}
    </div>
  )
}

// ─── 4. STAFF VIEW ────────────────────────────
function StaffView({ headers }: any) {
  const [staff, setStaff] = useState<any[]>([])
  const [isOpen, setIsOpen] = useState(false)

  const load = () => apiFetch(`${API_BASE}/staff`, { headers }).then(data => setStaff(Array.isArray(data) ? data : []))
  useEffect(() => { load() }, [headers])

  const save = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    try {
      await fetch(`${API_BASE}/staff`, { method: 'POST', headers, body: JSON.stringify(data) })
      setIsOpen(false); load()
    } catch (err) {
      alert('Greška pri konekciji sa bazom podataka za dodavanje radnika.')
    }
  }

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Osoblje</h2><button className="btn btn-primary btn-sm" onClick={() => setIsOpen(true)}>+ Dodaj Radnika</button></div>
      <div className="table-wrapper">
        <table>
          <thead><tr><th>Ime</th><th>Email</th><th>Uloga</th><th>Akcije</th></tr></thead>
          <tbody>{staff.map(s => (<tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{s.role}</td><td><button className="btn btn-sm btn-danger" onClick={async () => { await fetch(`${API_BASE}/staff/${s.id}`, { method: 'DELETE', headers }); load(); }}>Briši</button></td></tr>))}</tbody>
        </table>
      </div>
      {isOpen && (
        <div className="modal-backdrop"><div className="modal"><form onSubmit={save}>
          <div className="modal-header"><h3>Novi Radnik</h3></div>
          <div className="modal-body">
            <div className="form-group"><label>Ime prezime</label><input name="name" className="input" required /></div>
            <div className="form-group"><label>Email</label><input name="email" type="email" className="input" required /></div>
            <div className="form-group"><label>Inicijalna Lozinka</label><input name="password" type="password" className="input" required /></div>
            <div className="form-group"><label>Uloga</label><select name="role" className="input"><option value="MANAGER">Menadžer</option><option value="KITCHEN">Kuhinja</option><option value="WAITER">Konobar</option><option value="COURIER">Dostava</option></select></div>
          </div>
          <div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Otkaži</button><button type="submit" className="btn btn-primary">Sačuvaj</button></div>
        </form></div></div>
      )}
    </div>
  )
}

// ─── 5. ORDERS & KDS ──────────────────────────
function OrdersView({ headers }: any) {
  const [orders, setOrders] = useState<any[]>([])
  
  const load = () => {
    apiFetch(`${API_BASE}/orders`, { headers })
      .then(data => setOrders(Array.isArray(data.orders) ? data.orders : []))
      .catch(() => setOrders([]))
  }
  useEffect(() => { load() }, [headers])

  const updateStatus = async (id: string, status: string) => {
    await fetch(`${API_BASE}/orders/${id}/status`, { method: 'PATCH', headers, body: JSON.stringify({ status }) })
    load()
  }

  return (
    <div className="page-body"><div className="page-header"><h2 className="page-title">Narudžbine</h2></div>
      <div className="table-wrapper">
        <table>
          <thead><tr><th>#</th><th>Kupac</th><th>Iznos</th><th>Status</th><th>Akcija</th></tr></thead>
          <tbody>{orders.map(o => (
            <tr key={o.id}>
              <td><strong>#{o.orderNumber}</strong></td>
              <td>{o.guestName || o.customer?.name || "Anoniman"}</td>
              <td>{o.totalAmount} RSD</td>
              <td><span className="badge" style={{ backgroundColor: o.status === 'PENDING' ? '#fbbf24' : '#10b981' }}>{o.status}</span></td>
              <td>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {o.status === 'PENDING' && <button className="btn btn-sm btn-primary" onClick={() => updateStatus(o.id, 'CONFIRMED')}>Potvrdi</button>}
                    {o.status === 'READY' && <button className="btn btn-sm btn-secondary" onClick={() => updateStatus(o.id, 'ON_THE_WAY')}>Spremno za puts</button>}
                    <button className="btn btn-sm btn-danger" onClick={() => updateStatus(o.id, 'CANCELLED')}>Otkaži</button>
                  </div>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

function KdsMonitorView({ headers }: any) {
  const [tickets, setTickets] = useState<any[]>([])
  const [station, setStation] = useState('all')

  const load = () => {
    apiFetch(`${API_BASE}/orders?status=CONFIRMED,PREPARING`, { headers })
      .then(data => setTickets(Array.isArray(data.orders) ? data.orders : []))
      .catch(() => setTickets([]))
  }
  useEffect(() => {
    load()
    const int = setInterval(load, 5000)
    return () => clearInterval(int)
  }, [headers])

  const finishOrder = async (id: string) => {
    await fetch(`${API_BASE}/orders/${id}/status`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'READY' }) })
    load()
  }

  return (
    <div className="page-body kds-screen">
      <div className="page-header"><h2 className="page-title">Displej Kuhinje</h2>
         <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className={`btn ${station === 'all' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setStation('all')}>Sve Zaseke</button>
            <button className={`btn ${station === 'grill' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setStation('grill')}>Roštilj</button>
         </div>
      </div>
      <div className="grid-3">
        {tickets.filter(t => t.items && t.items.length > 0).map(t => (
          <div key={t.id} className="kds-ticket" style={{ borderTop: `4px solid #f59e0b` }}>
            <div className="kds-ticket-header">
              <div style={{ fontWeight: 800, fontSize: '1.2rem' }}>#{t.orderNumber}</div>
              <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>{t.type}</div>
            </div>
            <div className="kds-items">
              {t.items.map((item: any) => (
                <div key={item.id} className="kds-item-row">
                  <span className="qty">{item.quantity}x</span><span className="name">{item.menuItem?.name || 'Nepoznat artikal'}</span>
                </div>
              ))}
            </div>
            {t.notes && <div className="kds-notes">📝 {t.notes}</div>}
            <button className="btn btn-primary w-full" onClick={() => finishOrder(t.id)}>GOTOVO U KUHINJI</button>
          </div>
        ))}
        {tickets.length === 0 && <div className="empty-state">Kuhinja je slobodna. Čekamo narudžbine!</div>}
      </div>
    </div>
  )
}

// ─── 6. CUSTOMERS VIEW ────────────────────────
function CustomersView({ headers }: any) {
  const [customers, setCustomers] = useState<any[]>([])
  useEffect(() => {
    apiFetch(`${API_BASE}/customers`, { headers }).then(data => setCustomers(Array.isArray(data) ? data : [])).catch(() => {})
  }, [headers])

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Baza Kupaca</h2></div>
      <div className="table-wrapper">
        <table>
          <thead><tr><th>Ime</th><th>Telefon</th><th>Poeni Lojalnosti</th><th>Ukupno Potrošio</th></tr></thead>
          <tbody>{customers.map(c => (<tr key={c.id}><td>{c.name}</td><td>{c.phone}</td><td>{c.loyaltyPoints} poena</td><td>{c.totalSpent} RSD</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  )
}

// ─── 7. DELIVERY ZONES & LIVE MAP VIEW ───────────
function DeliveryView({ headers }: any) {
  const [zones, setZones] = useState<any[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [couriers, setCouriers] = useState<{courierId: string, orderId: string, lat: number, lng: number}[]>([])

  const load = () => apiFetch(`${API_BASE}/delivery/zones`, { headers }).then(data => setZones(Array.isArray(data) ? data : []))
  
  useEffect(() => {
    load()
    // Priključenje na live socket namespace vozača / porudžbina
    const socket = io('http://localhost:4000/courier', {
      auth: { tenantId: headers['x-tenant-slug'], courierId: 'admin_live_view_01' }
    })

    socket.on('admin:courier_position', (pos: any) => {
      setCouriers(prev => {
        const existing = prev.find(c => c.courierId === pos.courierId)
        if (existing) return prev.map(c => c.courierId === pos.courierId ? pos : c)
        return [...prev, pos]
      })
    })

    return () => { socket.disconnect() }
  }, [headers])

  const save = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target)) as Record<string, any>
    data.deliveryFee = parseFloat(data.deliveryFee as string)
    data.minOrder = parseFloat(data.minOrder as string)
    await fetch(`${API_BASE}/delivery/zones`, { method: 'POST', headers, body: JSON.stringify(data) })
    setIsOpen(false); load()
  }


  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Live GPS Praćenje & Zone Dostave</h2><button className="btn btn-primary btn-sm" onClick={() => setIsOpen(true)}>+ Nova Zona</button></div>
      
      {/* ── LIVE MAP CONTAINER ── */}
      <div style={{ marginBottom: '2rem' }}>
         <h4 style={{ marginBottom: '1rem', color: '#10b981' }}>📍 Aktivni Vozači Uživo ({couriers.length})</h4>
         <LiveMap couriers={couriers} />
      </div>

      <div className="table-wrapper">
        <table>
          <thead><tr><th>Naziv Zone</th><th>Cena Dostave</th><th>Min. Narudžbina</th><th>Udaljenost / Reon</th><th>Akcije</th></tr></thead>
          <tbody>{zones.map(z => (<tr key={z.id}><td>{z.name}</td><td>{z.deliveryFee} RSD</td><td>{z.minOrder} RSD</td><td>Map Reon (Aktivno)</td><td><button className="btn btn-sm btn-danger" onClick={async () => { await fetch(`${API_BASE}/delivery/zones/${z.id}`, { method: 'DELETE', headers }); load(); }}>Briši</button></td></tr>))}</tbody>
        </table>
      </div>
      {isOpen && (
        <div className="modal-backdrop"><div className="modal"><form onSubmit={save}>
          <div className="modal-header"><h3>Nova Zona Dostave</h3></div>
          <div className="modal-body">
            <div className="form-group"><label>Naziv Zone (Oblast)</label><input name="name" className="input" required /></div>
            <div className="grid-2">
              <div className="form-group"><label>Cena Dostave (RSD)</label><input name="deliveryFee" type="number" className="input" required /></div>
              <div className="form-group"><label>Min. Iznos Korpe (RSD)</label><input name="minOrder" type="number" className="input" required /></div>
            </div>
          </div>
          <div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Otkaži</button><button type="submit" className="btn btn-primary">Sačuvaj</button></div>
        </form></div></div>
      )}
    </div>
  )
}

// ─── 8. WEBHOOKS VIEW ─────────────────────────
function WebhooksView({ headers }: any) {
  const [webhooks, setWebhooks] = useState<any[]>([])
  const [isOpen, setIsOpen] = useState(false)

  const load = () => apiFetch(`${API_BASE}/webhooks`, { headers }).then(data => setWebhooks(Array.isArray(data) ? data : []))
  useEffect(() => { load() }, [headers])

  const save = async (e: any) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target)) as Record<string, any>
    data.events = [data.events as string] // Simplification for now
    try {
      await apiFetch(`${API_BASE}/webhooks`, { method: 'POST', headers, body: JSON.stringify(data) })
      setIsOpen(false); load()
    } catch (e: any) { alert(e.message) }
  }

  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Integracije (Webhooks)</h2><button className="btn btn-primary btn-sm" onClick={() => setIsOpen(true)}>+ Dodaj Webhook</button></div>
      <div className="table-wrapper">
        <table>
          <thead><tr><th>URL</th><th>Dogadjaji</th><th>Status</th><th>Akcija</th></tr></thead>
          <tbody>{webhooks.map(w => (<tr key={w.id}><td>{w.url}</td><td>{w.events?.join(', ')}</td><td>{w.lastStatus === 200 ? '✅ 200 OK' : '⚠️ Problem'}</td><td><button className="btn btn-sm btn-danger" onClick={async () => { await fetch(`${API_BASE}/webhooks/${w.id}`, { method: 'DELETE', headers }); load(); }}>Briši</button></td></tr>))}</tbody>
        </table>
      </div>
      {isOpen && (
        <div className="modal-backdrop"><div className="modal"><form onSubmit={save}>
          <div className="modal-header"><h3>Novi Webhook</h3></div>
          <div className="modal-body">
            <div className="form-group"><label>Payload URL</label><input name="url" type="url" className="input" required /></div>
            <div className="form-group"><label>Događaj za Triger</label><select name="events" className="input"><option value="order.created">Nova Narudžbina (order.created)</option><option value="order.updated">Promena Statusa (order.updated)</option></select></div>
          </div>
          <div className="modal-footer"><button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Otkaži</button><button type="submit" className="btn btn-primary">Sačuvaj</button></div>
        </form></div></div>
      )}
    </div>
  )
}

// ─── 9. SETTINGS VIEW ─────────────────────────
function SettingsView({ headers }: any) {
  return (
    <div className="page-body">
      <div className="page-header"><h2 className="page-title">Osnovna Podešavanja</h2></div>
      <div className="card" style={{ maxWidth: 600 }}>
        <h3>Opcije Platforme</h3>
        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Ove postavke kontrolišu prikaz na korisničkom portalu i integracije naplate.</p>
        <div style={{ marginTop: '2rem' }}>
          <button className="btn btn-primary w-full">Stripe Onboarding Povezivanje</button>
        </div>
      </div>
    </div>
  )
}
