import type { Metadata } from 'next'
import './globals.css'
import { CartProvider } from '../components/CartProvider'

export const metadata: Metadata = {
  title: 'RestoSaaS — White-Label Restaurant Platform',
  description: 'Launch your restaurant\'s digital presence in minutes. Orders, KDS, delivery tracking, loyalty — all in one platform.',
  keywords: 'restaurant SaaS, online ordering, KDS, delivery tracking, white-label',
  openGraph: {
    type: 'website',
    title: 'RestoSaaS',
    description: 'The complete white-label restaurant platform',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sr">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#09090b" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
      </head>
      <body>
        <CartProvider>
          {children}
        </CartProvider>
      </body>
    </html>
  )
}
