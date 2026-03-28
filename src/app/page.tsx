"use client"
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'

export default function SaaSPage() {
  const router = useRouter()

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: '#ffffff', 
      color: '#1A1A2E', 
      fontFamily: 'system-ui, -apple-system, sans-serif',
      overflowX: 'hidden'
    }}>
      {/* ── NAV ── */}
      <nav style={{ 
        padding: '1.5rem 2rem', 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        maxWidth: '1200px', 
        margin: '0 auto' 
      }}>
        <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#E85D26', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '2rem' }}>🍽️</span> RestoSaaS
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <button onClick={() => router.push('/login')} style={{ fontWeight: 600, background: 'none', border: 'none', color: '#1A1A2E', cursor: 'pointer' }}>Prijava</button>
          <button 
            onClick={() => router.push('/register')} 
            style={{ 
              background: '#E85D26', 
              color: 'white', 
              padding: '0.75rem 1.5rem', 
              borderRadius: '12px', 
              border: 'none', 
              fontWeight: 700, 
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(232, 93, 38, 0.3)'
            }}
          >
            Započni Besplatno
          </button>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section style={{ 
        padding: '6rem 2rem', 
        textAlign: 'center', 
        maxWidth: '1000px', 
        margin: '0 auto',
        position: 'relative'
      }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 style={{ 
            fontSize: 'clamp(2.5rem, 8vw, 4.5rem)', 
            fontWeight: 900, 
            lineHeight: 1.1, 
            marginBottom: '1.5rem',
            letterSpacing: '-2px'
          }}>
            Digitalna Transformacija <br/>
            <span style={{ color: '#E85D26' }}>Tvojeg Restorana</span>
          </h1>
          <p style={{ 
            fontSize: '1.25rem', 
            color: '#666', 
            maxWidth: '600px', 
            margin: '0 auto 3rem',
            lineHeight: 1.6
          }}>
            Kompletno rešenje za online naručivanje, KDS, vođenje zaliha i dostavu. 
            Sve što ti treba da podigneš biznis na viši nivo u jednom softveru.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button 
               onClick={() => router.push('/register')}
               style={{ 
                background: '#1A1A2E', 
                color: 'white', 
                padding: '1.2rem 2.5rem', 
                borderRadius: '16px', 
                border: 'none', 
                fontSize: '1.1rem',
                fontWeight: 700, 
                cursor: 'pointer'
              }}
            >
              🚀 Kreiraj svoj restoran
            </button>
            <button 
               onClick={() => router.push('/demo')}
               style={{ 
                background: '#f8f9fa', 
                color: '#1A1A2E', 
                padding: '1.2rem 2.5rem', 
                borderRadius: '16px', 
                border: '1px solid #ddd', 
                fontSize: '1.1rem',
                fontWeight: 700, 
                cursor: 'pointer'
              }}
            >
              Pogledaj Demo
            </button>
          </div>
        </motion.div>

        {/* Floating elements for visual pop */}
        <motion.div 
          animate={{ y: [0, -20, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
          style={{ position: 'absolute', top: '10%', right: '-5%', fontSize: '4rem', filter: 'blur(2px)', opacity: 0.4 }}
        >🍔</motion.div>
        <motion.div 
          animate={{ y: [0, 20, 0] }}
          transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
          style={{ position: 'absolute', bottom: '10%', left: '-5%', fontSize: '4rem', filter: 'blur(2px)', opacity: 0.4 }}
        >🍕</motion.div>
      </section>

      {/* ── FEATURES ── */}
      <section style={{ padding: '4rem 2rem', background: '#fcfcfc', borderTop: '1px solid #eee' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '4rem' }}>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 800 }}>Sve što ti treba na jednom mestu</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
            <FeatureCard 
              icon="📱" 
              title="Moderni Storefront" 
              desc="Prelepa web aplikacija za tvoje kupce, optimizovana za mobilne telefone." 
            />
            <FeatureCard 
              icon="🍳" 
              title="KDS Sistem" 
              desc="Real-time monitor za kuhinju koji ubrzava pripremu narudžbina." 
            />
            <FeatureCard 
              icon="🛵" 
              title="Live GPS Dostava" 
              desc="Prati svoje vozače uživo na mapi i obaveštavaj kupce o statusu." 
            />
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ padding: '4rem 2rem', background: '#1A1A2E', color: 'white', textAlign: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#E85D26', marginBottom: '1rem' }}>RestoSaaS</div>
          <p style={{ opacity: 0.6 }}>© 2026 Sva prava zadržana. Proizvedeno sa ❤️ za ugostitelje.</p>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ icon, title, desc }: any) {
  return (
    <div style={{ 
      background: 'white', 
      padding: '2.5rem', 
      borderRadius: '24px', 
      border: '1px solid #f0f0f0',
      boxShadow: '0 10px 30px rgba(0,0,0,0.02)'
    }}>
      <div style={{ fontSize: '3rem', marginBottom: '1.5rem' }}>{icon}</div>
      <h3 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '1rem' }}>{title}</h3>
      <p style={{ color: '#666', lineHeight: 1.6 }}>{desc}</p>
    </div>
  )
}
