import type { Metadata, Viewport } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import './globals.css'

const sans = Inter({ subsets: ['latin'], variable: '--font-sans' })
const display = Playfair_Display({ subsets: ['latin'], weight: ['600', '700', '800'], style: ['normal', 'italic'], variable: '--font-display' })

export const metadata: Metadata = {
  title: 'The Annual',
  description: 'Season-long team best ball: live scoring, leaderboards and standings.',
  openGraph: { type: 'website', siteName: 'The Annual', title: 'The Annual', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'The Annual' }] },
  twitter: { card: 'summary_large_image', title: 'The Annual', images: ['/og.jpg'] },
  manifest: '/manifest.json',
  icons: { apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'The Annual', statusBarStyle: 'black-translucent' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#efe7d4',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen bg-background font-sans">{children}</body>
    </html>
  )
}
