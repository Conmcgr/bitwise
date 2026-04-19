import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const limit = parseInt(searchParams.get('limit') ?? '10')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: sessions, error } = await supabase
    .from('chat_sessions')
    .select(`
      id,
      track_id,
      created_at,
      updated_at,
      messages,
      learning_tracks(title, icon)
    `)
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(limit)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Return sessions with a preview of the first message
  const withPreviews = (sessions ?? []).map(s => {
    const messages = s.messages as Array<{ role: string; content: string }>
    const firstUserMsg = messages.find(m => m.role === 'user')
    return {
      id: s.id,
      track_id: s.track_id,
      track: s.learning_tracks,
      created_at: s.created_at,
      updated_at: s.updated_at,
      message_count: messages.length,
      preview: firstUserMsg?.content?.slice(0, 80) ?? 'New conversation',
      messages: s.messages
    }
  })

  return NextResponse.json(withPreviews)
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url)
  const sessionId = searchParams.get('id')
  if (!sessionId) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { error } = await supabase
    .from('chat_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
