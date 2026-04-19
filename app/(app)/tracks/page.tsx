'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Loader2, BookMarked } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TrackCard } from '@/components/tracks/track-card'
import type { LearningTrack } from '@/types'

export default function TracksPage() {
  const [tracks, setTracks] = useState<LearningTrack[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/tracks')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setTracks(data)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto scrollbar-hide">
      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-zinc-100">Learning Tracks</h1>
          <Link href="/tracks/new">
            <Button size="sm" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New
            </Button>
          </Link>
        </div>

        {tracks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <BookMarked className="w-8 h-8 text-zinc-500" />
            </div>
            <div>
              <p className="font-semibold text-zinc-100">No tracks yet</p>
              <p className="text-sm text-zinc-500 mt-1">Create a learning track to start building your knowledge</p>
            </div>
            <Link href="/tracks/new">
              <Button>Create your first track</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {tracks.map(track => (
              <TrackCard key={track.id} track={track} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
