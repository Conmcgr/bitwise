import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL, generateWithRetry } from '@/lib/anthropic'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const trackId = searchParams.get('track_id')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Get user's current tracks
  const { data: tracks } = await supabase
    .from('learning_tracks')
    .select('id, title, description, config')
    .eq('user_id', user.id)
    .in('status', ['active', 'paused'])

  if (!tracks?.length) return NextResponse.json({ topic_suggestions: [], track_suggestions: [] })

  const currentTrack = trackId ? tracks.find(t => t.id === trackId) : null

  // Get some mastered topics for context
  const { data: masteredTopics } = await supabase
    .from('user_progress')
    .select('content_items(topics(title, track_id))')
    .eq('user_id', user.id)
    .eq('status', 'mastered')
    .limit(20)

  const masteredTopicNames = [...new Set(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (masteredTopics ?? []).map((p: any) => p.content_items?.topics?.title).filter(Boolean)
  )]

  const prompt = `You are a learning advisor. Based on what this person is studying, suggest what they should learn next.

Current learning tracks:
${tracks.map(t => `- "${t.title}": ${t.description}`).join('\n')}

Topics they've mastered: ${masteredTopicNames.length ? masteredTopicNames.join(', ') : 'just getting started'}
${currentTrack ? `\nCurrently focused on: "${currentTrack.title}"` : ''}

Generate suggestions as ONLY valid JSON:
{
  "topic_suggestions": [
    {
      "title": "Specific Topic Title",
      "description": "Why this topic makes sense as the next step",
      "track_id": "the track id this belongs to or null for a new track",
      "track_title": "the track this belongs to"
    }
  ],
  "track_suggestions": [
    {
      "title": "New Track Title",
      "description": "Brief description of what this track would cover",
      "icon": "📊",
      "reason": "Why this complements what they're already learning"
    }
  ]
}

Rules:
- topic_suggestions: 2-3 specific next topics within their current tracks
- track_suggestions: 1-2 complementary new learning tracks
- Be specific and practical — real topics, not generic
- Consider knowledge dependencies (what builds on what they've mastered)
- topic_suggestions should reference actual track_ids from the list above`

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return NextResponse.json({ topic_suggestions: [], track_suggestions: [] })

  try {
    const suggestions = JSON.parse(jsonMatch[0])
    return NextResponse.json(suggestions)
  } catch {
    return NextResponse.json({ topic_suggestions: [], track_suggestions: [] })
  }
}
