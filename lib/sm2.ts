export type SM2Rating = 0 | 1 | 2 | 3 | 4 | 5
export type UIRating = 'dont_know' | 'hard' | 'got_it' | 'easy'

export interface SM2State {
  ease_factor: number
  interval_days: number
  correct_count: number
  attempt_count: number
  next_review_at: string
}

export const DEFAULT_SM2_STATE: SM2State = {
  ease_factor: 2.5,
  interval_days: 0,
  correct_count: 0,
  attempt_count: 0,
  next_review_at: new Date().toISOString()
}

export function uiRatingToSM2(rating: UIRating): SM2Rating {
  const map: Record<UIRating, SM2Rating> = {
    dont_know: 1,
    hard: 3,
    got_it: 4,
    easy: 5
  }
  return map[rating]
}

export function calculateNextReview(state: SM2State, rating: SM2Rating): SM2State {
  const { ease_factor, interval_days, correct_count, attempt_count } = state
  const newAttemptCount = attempt_count + 1

  let newInterval: number
  let newEaseFactor = ease_factor
  let newCorrectCount: number

  if (rating >= 3) {
    // Correct response
    newCorrectCount = correct_count + 1

    if (correct_count === 0) {
      newInterval = 1
    } else if (correct_count === 1) {
      newInterval = 6
    } else {
      newInterval = Math.round(interval_days * ease_factor)
    }

    // Update ease factor
    const delta = 0.1 - (5 - rating) * (0.08 + (5 - rating) * 0.02)
    newEaseFactor = Math.max(1.3, ease_factor + delta)
  } else {
    // Incorrect — reset interval but keep ease factor
    newCorrectCount = 0
    newInterval = 1
  }

  const nextReview = new Date()
  nextReview.setDate(nextReview.getDate() + newInterval)

  return {
    ease_factor: newEaseFactor,
    interval_days: newInterval,
    correct_count: newCorrectCount,
    attempt_count: newAttemptCount,
    next_review_at: nextReview.toISOString()
  }
}

export function isOverdue(nextReviewAt: string): boolean {
  return new Date(nextReviewAt) <= new Date()
}

export function isDueToday(nextReviewAt: string): boolean {
  const review = new Date(nextReviewAt)
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  return review <= tomorrow
}
