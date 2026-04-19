'use client'

import { useEffect } from 'react'
import { syncPendingProgress } from '@/lib/offline-queue'

export function SWProvider() {
  useEffect(() => {
    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then(reg => console.log('SW registered:', reg.scope))
        .catch(err => console.error('SW registration failed:', err))
    }

    // Sync pending offline progress when back online
    async function handleOnline() {
      const synced = await syncPendingProgress()
      if (synced > 0) {
        console.log(`Synced ${synced} offline progress items`)
      }
    }

    window.addEventListener('online', handleOnline)

    // Also try syncing on load in case we missed coming back online
    if (navigator.onLine) {
      syncPendingProgress().catch(console.error)
    }

    return () => window.removeEventListener('online', handleOnline)
  }, [])

  return null
}
