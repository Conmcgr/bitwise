import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify track ownership
  const { data: track } = await supabase
    .from('learning_tracks')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!track) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: topics, error } = await supabase
    .from('topics')
    .select(`*, content_items(count)`)
    .eq('track_id', id)
    .order('order_index', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(topics)
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: track } = await supabase
    .from('learning_tracks')
    .select('id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!track) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await request.json()
  const { title, description, order_index } = body

  if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 })

  const { data: topic, error } = await supabase
    .from('topics')
    .insert({
      track_id: id,
      title,
      description: description ?? '',
      order_index: order_index ?? 0
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(topic, { status: 201 })
}
