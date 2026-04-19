import type { Metadata, Viewport } from 'next'
import './globals.css'
import { SWProvider } from '@/components/providers/sw-provider'
import { OfflineIndicator } from '@/components/ui/offline-indicator'

export const metadata: Metadata = {
  title: 'Bitwise — Personal Learning Platform',
  description: 'AI-powered personal tutor for busy learners',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Bitwise'
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#09090b'
}

export default function RootLayout({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full dark">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body className="h-full">
        <SWProvider />
        <OfflineIndicator />
        {children}
      </body>
    </html>
  )
}
