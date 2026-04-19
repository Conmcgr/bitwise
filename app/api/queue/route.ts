import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { buildQueue } from '@/lib/queue'
import type { ContentItem, UserProgress } from '@/types'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const limit = parseInt(searchParams.get('limit') ?? '20')
  const trackId = searchParams.get('track_id')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Get active tracks
  let tracksQuery = supabase
    .from('learning_tracks')
    .select('id, title, icon')
    .eq('user_id', user.id)
    .eq('status', 'active')

  if (trackId) {
    tracksQuery = tracksQuery.eq('id', trackId)
  }

  const { data: tracks } = await tracksQuery
  if (!tracks?.length) return NextResponse.json([])

  const trackIds = tracks.map(t => t.id)
  const trackMap = Object.fromEntries(tracks.map(t => [t.id, t]))

  // Get topics
  const { data: topics } = await supabase
    .from('topics')
    .select('id, track_id, title, description, order_index')
    .in('track_id', trackIds)
    .order('order_index', { ascending: true })

  if (!topics?.length) return NextResponse.json([])

  const topicIds = topics.map(t => t.id)
  const topicMap = Object.fromEntries(topics.map(t => [t.id, t]))

  // Get content items
  const { data: contentItems } = await supabase
    .from('content_items')
    .select('*')
    .in('topic_id', topicIds)

  if (!contentItems?.length) return NextResponse.json([])

  const contentIds = contentItems.map(c => c.id)

  // Get user progress for these items
  const { data: progressItems } = await supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', user.id)
    .in('content_item_id', contentIds)

  const progressMap = Object.fromEntries(
    (progressItems ?? []).map(p => [p.content_item_id, p])
  )

  // Enrich items with track + topic + progress
  const enriched = contentItems.map(item => {
    const topic = topicMap[item.topic_id]
    const track = topic ? trackMap[topic.track_id] : null
    const progress = progressMap[item.id]

    return {
      ...item,
      topic,
      track,
      progress
    }
  })

  const queue = buildQueue(enriched, limit)

  return NextResponse.json(queue)
}
