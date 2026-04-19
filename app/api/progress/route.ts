import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { calculateNextReview, uiRatingToSM2, DEFAULT_SM2_STATE } from '@/lib/sm2'
import type { UIRating } from '@/lib/sm2'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { content_item_id, rating, time_spent_seconds } = body as {
    content_item_id: string
    rating: UIRating | 'completed'
    time_spent_seconds?: number
  }

  if (!content_item_id) {
    return NextResponse.json({ error: 'content_item_id required' }, { status: 400 })
  }

  // Get existing progress
  const { data: existing } = await supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', user.id)
    .eq('content_item_id', content_item_id)
    .single()

  const currentState = existing ?? {
    ...DEFAULT_SM2_STATE,
    user_id: user.id,
    content_item_id,
    status: 'unseen'
  }

  let updates: Record<string, unknown>

  if (rating === 'completed') {
    // For explainers — mark as seen/mastered, no SRS
    updates = {
      status: 'mastered',
      attempt_count: (currentState.attempt_count ?? 0) + 1,
      last_seen_at: new Date().toISOString(),
      next_review_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    }
  } else {
    const sm2Rating = uiRatingToSM2(rating)
    const nextState = calculateNextReview(
      {
        ease_factor: currentState.ease_factor ?? 2.5,
        interval_days: currentState.interval_days ?? 0,
        correct_count: currentState.correct_count ?? 0,
        attempt_count: currentState.attempt_count ?? 0,
        next_review_at: currentState.next_review_at ?? new Date().toISOString()
      },
      sm2Rating
    )

    const isCorrect = sm2Rating >= 3
    const newStatus = nextState.correct_count >= 3 ? 'mastered' : isCorrect ? 'attempted' : 'attempted'

    updates = {
      ...nextState,
      status: newStatus,
      last_seen_at: new Date().toISOString(),
      user_id: user.id,
      content_item_id
    }
  }

  // Upsert progress
  const { data: progress, error } = await supabase
    .from('user_progress')
    .upsert(
      { ...updates, user_id: user.id, content_item_id },
      { onConflict: 'user_id,content_item_id' }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Update daily activity
  await updateDailyActivity(supabase, user.id, content_item_id, time_spent_seconds ?? 0)

  return NextResponse.json(progress)
}

async function updateDailyActivity(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
  contentItemId: string,
  timeSpent: number
) {
  const today = new Date().toISOString().split('T')[0]

  // Get track for this content item
  const { data: item } = await supabase
    .from('content_items')
    .select('topic_id, topics(track_id)')
    .eq('id', contentItemId)
    .single()

  const trackId = item?.topics?.track_id

  const { data: existing } = await supabase
    .from('daily_activity')
    .select('*')
    .eq('user_id', userId)
    .eq('date', today)
    .single()

  if (existing) {
    const tracksSet = new Set<string>(existing.tracks_touched ?? [])
    if (trackId) tracksSet.add(trackId)
    await supabase
      .from('daily_activity')
      .update({
        items_completed: existing.items_completed + 1,
        time_spent_seconds: existing.time_spent_seconds + timeSpent,
        tracks_touched: Array.from(tracksSet)
      })
      .eq('id', existing.id)
  } else {
    // Calculate streak
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    const { data: yest } = await supabase
      .from('daily_activity')
      .select('streak_count')
      .eq('user_id', userId)
      .eq('date', yesterday.toISOString().split('T')[0])
      .single()

    await supabase.from('daily_activity').insert({
      user_id: userId,
      date: today,
      items_completed: 1,
      time_spent_seconds: timeSpent,
      tracks_touched: trackId ? [trackId] : [],
      streak_count: (yest?.streak_count ?? 0) + 1
    })
  }
}
