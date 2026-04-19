import type { QueueItem } from '@/types'
import type { UIRating } from '@/lib/sm2'

const QUEUE_KEY = 'bitwise_cached_queue'
const PENDING_KEY = 'bitwise_pending_progress'

export interface PendingProgress {
  content_item_id: string
  rating: UIRating | 'completed'
  time_spent_seconds: number
  queued_at: string
}

// ─── Queue Cache (for offline learn mode) ─────────────────────────────────────
export function cacheQueue(items: QueueItem[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items))
  } catch {
    // Storage quota exceeded — ignore
  }
}

export function getCachedQueue(): QueueItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

// ─── Pending Progress (offline → sync when back online) ──────────────────────
export function queuePendingProgress(item: Omit<PendingProgress, 'queued_at'>) {
  try {
    const existing = getPendingProgress()
    existing.push({ ...item, queued_at: new Date().toISOString() })
    localStorage.setItem(PENDING_KEY, JSON.stringify(existing))
  } catch {
    // Ignore
  }
}

export function getPendingProgress(): PendingProgress[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function clearPendingProgress() {
  localStorage.removeItem(PENDING_KEY)
}

export async function syncPendingProgress(): Promise<number> {
  const pending = getPendingProgress()
  if (!pending.length) return 0

  let synced = 0
  const failed: PendingProgress[] = []

  for (const item of pending) {
    try {
      const res = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content_item_id: item.content_item_id,
          rating: item.rating,
          time_spent_seconds: item.time_spent_seconds
        })
      })
      if (res.ok) {
        synced++
      } else {
        failed.push(item)
      }
    } catch {
      failed.push(item)
    }
  }

  if (failed.length > 0) {
    localStorage.setItem(PENDING_KEY, JSON.stringify(failed))
  } else {
    clearPendingProgress()
  }

  return synced
}
