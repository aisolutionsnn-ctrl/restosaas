"use client"
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'

export default function RegisterPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    restaurantName: '',
    restaurantSlug: ''
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    if (name === 'restaurantName' && !formData.restaurantSlug) {
      setFormData(prev => ({ 
        ...prev, 
        [name]: value, 
        restaurantSlug: value.toLowerCase().replace(/[^a-z0-9]/g, '-') 
      }))
    } else {
      setFormData(prev => ({ ...prev, [name]: value }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('http://localhost:4000/api/auth/register-owner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      const contentType = res.headers.get('content-type')
      const data = contentType?.includes('application/json') ? await res.json() : null

      if (!res.ok) {
        throw new Error(data?.error || `Greška pri registraciji: ${res.status}`)
      }
      if (!data) {
        throw new Error('Server nije vratio JSON. Proveri port 4000.')
      }

      // Store tokens and tenant info
      localStorage.setItem('accessToken', data.accessToken)
      localStorage.setItem('refreshToken', data.refreshToken)
      localStorage.setItem('currentTenant', JSON.stringify(data.tenant))
      localStorage.setItem('user', JSON.stringify(data.user))

      // Redirect to admin of the new restaurant
      window.location.href = `http://${data.tenant.slug}.localhost:3000/admin`
    } catch (err: any) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8f9fa', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        style={{ 
          background: 'white', 
          width: '450px', 
          padding: '2.5rem', 
          borderRadius: '24px', 
          boxShadow: '0 20px 60px rgba(0,0,0,0.05)',
          border: '1px solid #eee'
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🚀</div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 900 }}>Pridruži se platformi</h1>
          <p style={{ color: '#666' }}>Postavi svoj restoran za samo 2 minuta.</p>
        </div>

        {error && (
          <div style={{ background: '#fff1f0', color: '#cf1322', padding: '1rem', borderRadius: '12px', marginBottom: '1.5rem', fontSize: '0.9rem', border: '1px solid #ffccc7' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div 
                key="step1" 
                initial={{ opacity: 0, x: -20 }} 
                animate={{ opacity: 1, x: 0 }} 
                exit={{ opacity: 0, x: 20 }}
              >
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={labelStyle}>Tvoje Puno Ime</label>
                  <input name="name" style={inputStyle} value={formData.name} onChange={handleChange} placeholder="Npr. Marko Marković" required />
                </div>
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={labelStyle}>Email Adresa</label>
                  <input name="email" type="email" style={inputStyle} value={formData.email} onChange={handleChange} placeholder="marko@primer.rs" required />
                </div>
                <div style={{ marginBottom: '2rem' }}>
                  <label style={labelStyle}>Lozinka</label>
                  <input name="password" type="password" style={inputStyle} value={formData.password} onChange={handleChange} placeholder="Najmanje 8 karaktera" required />
                </div>
                <button type="button" onClick={() => setStep(2)} style={btnPrimary} disabled={!formData.name || !formData.email || !formData.password}>
                  Sledeći Korak →
                </button>
              </motion.div>
            ) : (
              <motion.div 
                key="step2" 
                initial={{ opacity: 0, x: 20 }} 
                animate={{ opacity: 1, x: 0 }} 
                exit={{ opacity: 0, x: -20 }}
              >
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={labelStyle}>Naziv Restorana</label>
                  <input name="restaurantName" style={inputStyle} value={formData.restaurantName} onChange={handleChange} placeholder="Npr. Balkan Grill" required />
                </div>
                <div style={{ marginBottom: '2rem' }}>
                  <label style={labelStyle}>ID Restorana (subdomen)</label>
                  <div style={{ position: 'relative' }}>
                    <input name="restaurantSlug" style={inputStyle} value={formData.restaurantSlug} onChange={handleChange} placeholder="balkan-grill" required />
                    <span style={{ position: 'absolute', right: '1rem', top: '1.1rem', color: '#999', fontSize: '0.9rem' }}>.restosaas.com</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <button type="button" onClick={() => setStep(1)} style={btnGhost}>Nazad</button>
                  <button type="submit" style={btnPrimary} disabled={loading}>
                    {loading ? 'Kreiranje baze...' : 'Završi i kreiraj restoran ✨'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.9rem', color: '#666' }}>
          Već imaš nalog? <button onClick={() => router.push('/login')} style={{ background: 'none', border: 'none', color: '#E85D26', fontWeight: 700, cursor: 'pointer' }}>Prijavi se</button>
        </div>
      </motion.div>
    </div>
  )
}

const labelStyle = { display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 700, color: '#1A1A2E' }
const inputStyle = { width: '100%', padding: '1.1rem', borderRadius: '12px', border: '1px solid #ddd', fontSize: '1rem', transition: 'border 0.2s', outlineColor: '#E85D26' }
const btnPrimary = { width: '100%', padding: '1.1rem', background: '#E85D26', color: 'white', borderRadius: '16px', border: 'none', fontSize: '1rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 14px rgba(232, 93, 38, 0.3)' }
const btnGhost = { padding: '1.1rem 2rem', background: 'none', border: '1px solid #ddd', color: '#1A1A2E', borderRadius: '16px', fontWeight: 700, cursor: 'pointer' }
