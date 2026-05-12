import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params
  const supabase = await createServiceClient()

  // Look up the share token
  const { data: share } = await supabase
    .from('shared_tracks')
    .select('track_id, view_count')
    .eq('token', token)
    .single()

  if (!share) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Increment view count
  await supabase
    .from('shared_tracks')
    .update({ view_count: share.view_count + 1 })
    .eq('token', token)

  // Get track + topics
  const { data: track } = await supabase
    .from('learning_tracks')
    .select('id, title, description, icon, config')
    .eq('id', share.track_id)
    .single()

  if (!track) return NextResponse.json({ error: 'Track not found' }, { status: 404 })

  const { data: topics } = await supabase
    .from('topics')
    .select('id, title, description, order_index')
    .eq('track_id', share.track_id)
    .order('order_index', { ascending: true })

  return NextResponse.json({ track, topics: topics ?? [], token })
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params
  const userClient = await createClient()
  const { data: { user } } = await userClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Use service client to read shared data (bypasses RLS)
  const supabase = await createServiceClient()

  // Get the shared data
  const { data: share } = await supabase
    .from('shared_tracks')
    .select('track_id')
    .eq('token', token)
    .single()

  if (!share) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: sourceTrack } = await supabase
    .from('learning_tracks')
    .select('title, description, icon, config')
    .eq('id', share.track_id)
    .single()

  if (!sourceTrack) return NextResponse.json({ error: 'Source track not found' }, { status: 404 })

  const { data: sourceTopics } = await supabase
    .from('topics')
    .select('title, description, order_index')
    .eq('track_id', share.track_id)
    .order('order_index', { ascending: true })

  // Create the track for this user
  const { data: newTrack, error: trackError } = await supabase
    .from('learning_tracks')
    .insert({
      user_id: user.id,
      title: sourceTrack.title,
      description: sourceTrack.description,
      icon: sourceTrack.icon,
      config: sourceTrack.config
    })
    .select('id')
    .single()

  if (trackError) return NextResponse.json({ error: trackError.message }, { status: 500 })

  // Create topics
  if (sourceTopics?.length) {
    await supabase.from('topics').insert(
      sourceTopics.map(t => ({
        track_id: newTrack.id,
        title: t.title,
        description: t.description,
        order_index: t.order_index
      }))
    )
  }

  return NextResponse.json({ track_id: newTrack.id })
}
