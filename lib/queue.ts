import type { ContentItem, UserProgress, QueueItem } from '@/types'
import { isOverdue, isDueToday } from './sm2'

type ItemWithProgress = ContentItem & { progress?: UserProgress }

/**
 * Builds a prioritized queue of content items.
 *
 * Priority order:
 * 1. Overdue SRS items (oldest first)
 * 2. Items due today
 * 3. New content in active topic (linear progression)
 * 4. New items from other topics
 */
export function buildQueue(items: ItemWithProgress[], limit = 20): QueueItem[] {
  const scored = items.map(item => ({
    ...item,
    priority_score: scoreItem(item)
  }))

  return scored
    .sort((a, b) => b.priority_score - a.priority_score)
    .slice(0, limit)
}

function scoreItem(item: ItemWithProgress): number {
  const { progress } = item

  // Base score by status
  if (!progress || progress.status === 'unseen') {
    return 500 // new items have medium-high priority
  }

  if (progress.status === 'mastered') {
    if (!isOverdue(progress.next_review_at)) return 10 // mastered, not due
  }

  if (isOverdue(progress.next_review_at)) {
    // Overdue: score proportional to how overdue
    const daysOverdue =
      (Date.now() - new Date(progress.next_review_at).getTime()) /
      (1000 * 60 * 60 * 24)
    return 1000 + daysOverdue * 10
  }

  if (isDueToday(progress.next_review_at)) {
    return 800
  }

  // Seen but not mastered, not due yet
  return 300
}

export function needsRefill(currentSize: number, threshold = 10): boolean {
  return currentSize < threshold
}
