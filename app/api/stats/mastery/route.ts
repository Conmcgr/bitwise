import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tracks } = await supabase
    .from('learning_tracks')
    .select('id, title, icon, status')
    .eq('user_id', user.id)
    .in('status', ['active', 'paused', 'completed'])
    .order('created_at', { ascending: true })

  if (!tracks?.length) return NextResponse.json([])

  const result = await Promise.all(
    tracks.map(async track => {
      const { data: topics } = await supabase
        .from('topics')
        .select('id, title, order_index')
        .eq('track_id', track.id)
        .order('order_index', { ascending: true })

      if (!topics?.length) return { ...track, topics: [] }

      const topicsWithMastery = await Promise.all(
        topics.map(async topic => {
          const { data: items } = await supabase
            .from('content_items')
            .select('id')
            .eq('topic_id', topic.id)

          const itemIds = (items ?? []).map(i => i.id)
          if (!itemIds.length) {
            return { ...topic, total: 0, mastered: 0, attempted: 0, mastery_pct: 0 }
          }

          const { data: progress } = await supabase
            .from('user_progress')
            .select('status')
            .eq('user_id', user.id)
            .in('content_item_id', itemIds)

          const progressList = progress ?? []
          const mastered = progressList.filter(p => p.status === 'mastered').length
          const attempted = progressList.filter(p => p.status === 'attempted').length

          return {
            ...topic,
            total: itemIds.length,
            mastered,
            attempted,
            mastery_pct: itemIds.length > 0 ? (mastered / itemIds.length) * 100 : 0
          }
        })
      )

      return { ...track, topics: topicsWithMastery }
    })
  )

  return NextResponse.json(result)
}
