'use client'

import { WifiOff, BookOpen } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function OfflinePage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-6 gap-5">
      <div className="w-16 h-16 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center">
        <WifiOff className="w-8 h-8 text-zinc-500" />
      </div>
      <div>
        <h1 className="text-xl font-bold text-zinc-100">You&apos;re offline</h1>
        <p className="text-sm text-zinc-500 mt-2 leading-relaxed">
          No internet connection detected. Previously cached content is still available.
        </p>
      </div>
      <div className="flex flex-col gap-2 w-full max-w-xs">
        <Link href="/learn">
          <Button size="full" className="gap-2">
            <BookOpen className="w-4 h-4" />
            Continue learning (cached)
          </Button>
        </Link>
        <button
          onClick={() => window.location.reload()}
          className="text-sm text-zinc-500 hover:text-zinc-300 transition-colors py-2"
        >
          Try reconnecting
        </button>
      </div>
    </div>
  )
}
