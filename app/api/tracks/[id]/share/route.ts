import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Verify ownership
  const { data: track } = await supabase
    .from('learning_tracks')
    .select('id, title')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!track) return NextResponse.json({ error: 'Track not found' }, { status: 404 })

  // Check if a share already exists
  const { data: existing } = await supabase
    .from('shared_tracks')
    .select('token')
    .eq('track_id', id)
    .single()

  if (existing) {
    return NextResponse.json({ token: existing.token })
  }

  // Create new share
  const { data: share, error } = await supabase
    .from('shared_tracks')
    .insert({ track_id: id })
    .select('token')
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ token: share.token })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await supabase
    .from('shared_tracks')
    .delete()
    .eq('track_id', id)

  return NextResponse.json({ success: true })
}
