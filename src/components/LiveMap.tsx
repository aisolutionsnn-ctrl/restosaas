"use client"
import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

// Open Source Leaflet Icons from UNPKG CDN (fixes Webpack import issues)
const customIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

export default function LiveMap({ couriers, center = [44.7866, 20.4489] }: { couriers: any[], center?: [number, number] }) {
  // Sprečavamo SSR greške tako što renderujemo mapu samo na klijentu
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div style={{ height: '400px', width: '100%', background: '#18181b', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a1a1aa' }}>
        Inicijalizacija GPS Sistema...
      </div>
    )
  }

  return (
    <div style={{ height: '400px', width: '100%', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid var(--border)' }}>
      <MapContainer center={center as L.LatLngExpression} zoom={13} style={{ height: '100%', width: '100%', zIndex: 0 }}>
        {/* Tamna tema mape - CARTO Dark Matter (Besplatno) */}
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />
        {couriers.map((c) => (
          <Marker key={c.courierId} position={[c.lat, c.lng]} icon={customIcon}>
            <Popup>
              <div style={{ color: 'black' }}>
                <strong style={{ fontSize: '1rem', display: 'block' }}>Dostavljač {c.courierId}</strong>
                <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>GPS Signal Uživo</span><br/>
                <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 'bold' }}>Narudžbina #{c.orderId}</span>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
