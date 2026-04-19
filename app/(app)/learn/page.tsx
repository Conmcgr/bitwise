'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { ArrowLeft, Loader2, PackageOpen } from 'lucide-react'
import Link from 'next/link'
import { Flashcard } from '@/components/learning/flashcard'
import { QuizCard } from '@/components/learning/quiz-card'
import { Explainer } from '@/components/learning/explainer'
import { ArticleSummary } from '@/components/learning/article-summary'
import { Exercise } from '@/components/learning/exercise'
import { Button } from '@/components/ui/button'
import { cacheQueue, getCachedQueue } from '@/lib/offline-queue'
import type { QueueItem } from '@/types'
import type { UIRating } from '@/lib/sm2'

function LearnContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const trackId = searchParams.get('track_id')
  const typeFilter = searchParams.get('type')
  const startItemId = searchParams.get('item_id')

  const [queue, setQueue] = useState<QueueItem[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [isRecordingProgress, setIsRecordingProgress] = useState(false)
  const [sessionStart] = useState(Date.now())

  const currentItem = queue[currentIndex]
  const queuePosition = queue.length > 0 ? `${currentIndex + 1} / ${queue.length}` : undefined

  const loadQueue = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '30' })
      if (trackId) params.set('track_id', trackId)

      let items: QueueItem[] = []
      try {
        const data: QueueItem[] = await fetch(`/api/queue?${params}`).then(r => r.json())
        items = Array.isArray(data) ? data : []
        // Cache for offline use
        if (items.length > 0) cacheQueue(items)
      } catch {
        // Offline — use cached queue
        items = getCachedQueue()
      }

      // Filter by type if requested
      if (typeFilter) {
        items = items.filter(item => item.type === typeFilter)
      }

      // If a specific item was requested, put it first
      if (startItemId) {
        const idx = items.findIndex(i => i.id === startItemId)
        if (idx > 0) {
          const [item] = items.splice(idx, 1)
          items.unshift(item)
        }
      }

      setQueue(items)

      // Trigger background refill if queue is running low
      if (items.length < 10) {
        fetch('/api/queue/refill', { method: 'POST' }).catch(() => {})
      }
    } catch (err) {
      console.error('Failed to load queue:', err)
    } finally {
      setLoading(false)
    }
  }, [trackId, typeFilter, startItemId])

  useEffect(() => {
    loadQueue()
  }, [loadQueue])

  async function recordProgress(
    itemId: string,
    rating: UIRating | 'completed'
  ) {
    setIsRecordingProgress(true)
    const timeSpent = Math.round((Date.now() - sessionStart) / 1000)
    try {
      await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content_item_id: itemId,
          rating,
          time_spent_seconds: Math.min(timeSpent, 300)
        })
      })
    } catch (err) {
      console.error('Failed to record progress:', err)
    } finally {
      setIsRecordingProgress(false)
    }
  }

  function advance() {
    if (currentIndex < queue.length - 1) {
      setCurrentIndex(i => i + 1)
    } else {
      // Queue exhausted — refill
      loadQueue().then(() => setCurrentIndex(0))
    }
  }

  async function handleFlashcardRate(rating: UIRating) {
    if (!currentItem) return
    await recordProgress(currentItem.id, rating)
    advance()
  }

  async function handleQuizComplete(correct: boolean) {
    if (!currentItem) return
    await recordProgress(currentItem.id, correct ? 'got_it' : 'dont_know')
    advance()
  }

  async function handleExplainerComplete() {
    if (!currentItem) return
    await recordProgress(currentItem.id, 'completed')
    advance()
  }

  async function handleRegenerate(level: 'simpler' | 'deeper') {
    if (!currentItem) return
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: level,
        item_id: currentItem.id,
        track_id: currentItem.track?.id,
        topic_id: currentItem.topic_id,
        topic_title: currentItem.topic?.title ?? '',
        track_title: currentItem.track?.title ?? '',
        skill_level: 'intermediate'
      })
    })
    if (res.ok) {
      const updated = await res.json()
      setQueue(q =>
        q.map(item => (item.id === currentItem.id ? { ...item, ...updated } : item))
      )
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    )
  }

  if (!currentItem) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center gap-4 px-6">
        <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center">
          <PackageOpen className="w-8 h-8 text-zinc-500" />
        </div>
        <div>
          <p className="font-semibold text-zinc-100">All caught up!</p>
          <p className="text-sm text-zinc-500 mt-1">No items to review right now. Check back later or explore your tracks.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/home"><Button variant="secondary">Home</Button></Link>
          <Link href="/tracks"><Button>Browse Tracks</Button></Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full px-4 py-4">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4 flex-none">
        <button
          onClick={() => router.back()}
          className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 bg-zinc-800 rounded-full h-1.5 overflow-hidden">
          <div
            className="h-full bg-violet-500 transition-all duration-500"
            style={{ width: `${((currentIndex) / Math.max(queue.length, 1)) * 100}%` }}
          />
        </div>
        <span className="text-xs text-zinc-500 w-12 text-right">{queuePosition}</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {currentItem.type === 'flashcard' && (
          <Flashcard
            key={currentItem.id}
            item={currentItem}
            onRate={handleFlashcardRate}
            queuePosition={queuePosition}
          />
        )}
        {currentItem.type === 'quiz' && (
          <QuizCard
            key={currentItem.id}
            item={currentItem}
            onComplete={handleQuizComplete}
            queuePosition={queuePosition}
          />
        )}
        {currentItem.type === 'explainer' && (
          <Explainer
            key={currentItem.id}
            item={currentItem}
            onComplete={handleExplainerComplete}
            onRegenerate={handleRegenerate}
            queuePosition={queuePosition}
          />
        )}
        {currentItem.type === 'article_summary' && (
          <ArticleSummary
            key={currentItem.id}
            item={currentItem}
            onComplete={handleExplainerComplete}
            queuePosition={queuePosition}
          />
        )}
        {currentItem.type === 'exercise' && (
          <Exercise
            key={currentItem.id}
            item={currentItem}
            onComplete={handleExplainerComplete}
            queuePosition={queuePosition}
          />
        )}
      </div>
    </div>
  )
}

export default function LearnPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    }>
      <LearnContent />
    </Suspense>
  )
}
