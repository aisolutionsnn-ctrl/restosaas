"use client"
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'

export default function LoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('http://localhost:4000/api/auth/login-global', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      const contentType = res.headers.get('content-type')
      const data = contentType?.includes('application/json') ? await res.json() : null
      
      if (!res.ok) {
        throw new Error(data?.error || `Server javlja grešku: ${res.status}`)
      }
      if (!data) {
        throw new Error('Server nije vratio JSON. Proveri API server.')
      }

      // Store tokens and user info
      localStorage.setItem('accessToken', data.accessToken)
      localStorage.setItem('refreshToken', data.refreshToken)
      localStorage.setItem('user', JSON.stringify(data.user))
      localStorage.setItem('tenants', JSON.stringify(data.tenants))

      // If user has only one restaurant, redirect to it
      if (data.tenants && data.tenants.length === 1) {
        localStorage.setItem('currentTenant', JSON.stringify(data.tenants[0]))
        window.location.href = `http://${data.tenants[0].slug}.localhost:3000/admin`
      } else if (data.tenants && data.tenants.length > 1) {
        // Redirect to a selection screen (or just show it here)
        router.push('/dashboard/select-restaurant')
      } else {
        throw new Error('Nemaš nijedan registrovan restoran.')
      }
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
          width: '400px', 
          padding: '2.5rem', 
          borderRadius: '24px', 
          boxShadow: '0 20px 60px rgba(0,0,0,0.05)',
          border: '1px solid #eee'
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>👋</div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 900 }}>Dobrodošao nazad</h1>
          <p style={{ color: '#666' }}>Prijavi se na svoj vlasnički nalog.</p>
        </div>

        {error && (
          <div style={{ background: '#fff1f0', color: '#cf1322', padding: '1rem', borderRadius: '12px', marginBottom: '1.5rem', fontSize: '0.9rem', border: '1px solid #ffccc7' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '1.5rem' }}>
            <label style={labelStyle}>Email Adresa</label>
            <input name="email" type="email" style={inputStyle} value={formData.email} onChange={handleChange} placeholder="Email" required />
          </div>
          <div style={{ marginBottom: '2rem' }}>
            <label style={labelStyle}>Lozinka</label>
            <input name="password" type="password" style={inputStyle} value={formData.password} onChange={handleChange} placeholder="Lozinka" required />
          </div>
          <button type="submit" style={btnPrimary} disabled={loading}>
            {loading ? 'Prijava...' : 'Prijavi se na sistem'}
          </button>
        </form>

        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.9rem', color: '#666' }}>
          Još uvek nemaš nalog? <button onClick={() => router.push('/register')} style={{ background: 'none', border: 'none', color: '#E85D26', fontWeight: 700, cursor: 'pointer' }}>Započni ovde</button>
        </div>
      </motion.div>
    </div>
  )
}

const labelStyle = { display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', fontWeight: 700, color: '#1A1A2E' }
const inputStyle = { width: '100%', padding: '1.1rem', borderRadius: '12px', border: '1px solid #ddd', fontSize: '1rem', transition: 'border 0.2s', outlineColor: '#E85D26' }
const btnPrimary = { width: '100%', padding: '1.1rem', background: '#E85D26', color: 'white', borderRadius: '16px', border: 'none', fontSize: '1rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 14px rgba(232, 93, 38, 0.3)' }
