import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const today = new Date().toISOString().split('T')[0]
  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)

  // Parallel queries
  const [
    tracksRes,
    todayActivityRes,
    weekActivityRes,
    dueTodayRes
  ] = await Promise.all([
    supabase
      .from('learning_tracks')
      .select('id, title, icon')
      .eq('user_id', user.id)
      .eq('status', 'active'),

    supabase
      .from('daily_activity')
      .select('items_completed, time_spent_seconds, streak_count')
      .eq('user_id', user.id)
      .eq('date', today)
      .single(),

    supabase
      .from('daily_activity')
      .select('items_completed, time_spent_seconds')
      .eq('user_id', user.id)
      .gte('date', weekAgo.toISOString().split('T')[0]),

    supabase
      .from('user_progress')
      .select('id')
      .eq('user_id', user.id)
      .lte('next_review_at', new Date().toISOString())
  ])

  const tracks = tracksRes.data ?? []
  const todayActivity = todayActivityRes.data
  const weekActivity = weekActivityRes.data ?? []

  // Track progress
  const trackProgress = await Promise.all(
    tracks.map(async track => {
      const { data: topicIds } = await supabase
        .from('topics')
        .select('id')
        .eq('track_id', track.id)

      if (!topicIds?.length) return { ...track, progress_pct: 0, mastered: 0, total: 0 }

      const ids = topicIds.map(t => t.id)

      const { data: allContent } = await supabase
        .from('content_items')
        .select('id')
        .in('topic_id', ids)

      const contentIds = (allContent ?? []).map(c => c.id)
      if (!contentIds.length) return { ...track, progress_pct: 0, mastered: 0, total: 0 }

      const { data: mastered } = await supabase
        .from('user_progress')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'mastered')
        .in('content_item_id', contentIds)

      const masteredCount = mastered?.length ?? 0
      return {
        ...track,
        mastered: masteredCount,
        total: contentIds.length,
        progress_pct: (masteredCount / contentIds.length) * 100
      }
    })
  )

  // Total mastered across all tracks
  const { data: totalMastered } = await supabase
    .from('user_progress')
    .select('id', { count: 'exact' })
    .eq('user_id', user.id)
    .eq('status', 'mastered')

  const weeklyItems = weekActivity.reduce((sum, d) => sum + (d.items_completed ?? 0), 0)
  const weeklySeconds = weekActivity.reduce((sum, d) => sum + (d.time_spent_seconds ?? 0), 0)

  // Due tomorrow
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(23, 59, 59, 999)
  const { data: dueTomorrow } = await supabase
    .from('user_progress')
    .select('id')
    .eq('user_id', user.id)
    .gt('next_review_at', new Date().toISOString())
    .lte('next_review_at', tomorrow.toISOString())

  return NextResponse.json({
    streak_count: todayActivity?.streak_count ?? 0,
    items_today: todayActivity?.items_completed ?? 0,
    total_mastered: totalMastered?.length ?? 0,
    active_tracks: tracks.length,
    review_due_count: dueTodayRes.data?.length ?? 0,
    review_due_tomorrow: dueTomorrow?.length ?? 0,
    weekly_items: weeklyItems,
    weekly_minutes: Math.round(weeklySeconds / 60),
    tracks: trackProgress
  })
}
