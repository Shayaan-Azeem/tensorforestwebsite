import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap', variable: '--font-plex' })
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], display: 'swap', variable: '--font-plex-mono' })

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'TensorForest | Open source forest mapping drones',
  description:
    'Three students in Oakville building open source drones with LiDAR and a full spectrum camera to map vegetation, wildfire fuel, and soil carbon.',
  openGraph: {
    title: 'TensorForest | Open source forest mapping drones',
    description:
      'Open source drones with LiDAR and full spectrum imagery for forest health, wildfire fuel mapping, and Canadian peatland carbon modelling.',
    type: 'website',
    images: [{ url: '/writing/placed.jpg', alt: 'TensorForest Oakville aerial survey' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TensorForest | Open source forest mapping drones',
    description:
      'Open source drones with LiDAR and full spectrum imagery for forest health, wildfire fuel mapping, and Canadian peatland carbon modelling.',
    images: ['/writing/placed.jpg'],
  },
}

export const viewport: Viewport = { themeColor: '#090b09' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${plex.variable} ${plexMono.variable}`}>
      <body className="font-sans">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
