import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL, generateWithRetry } from '@/lib/anthropic'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { track_id } = body

  // Find the first topic in this track that has no content yet
  let topicsQuery = supabase
    .from('topics')
    .select(`
      id, title, description, track_id,
      content_items(count)
    `)
    .order('order_index', { ascending: true })

  if (track_id) {
    topicsQuery = topicsQuery.eq('track_id', track_id)
  } else {
    // Get topics from all active tracks
    const { data: tracks } = await supabase
      .from('learning_tracks')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'active')

    const trackIds = (tracks ?? []).map(t => t.id)
    if (!trackIds.length) return NextResponse.json({ generated: 0 })
    topicsQuery = topicsQuery.in('track_id', trackIds)
  }

  const { data: topics } = await topicsQuery

  // Find topics that need content (0 items)
  const needsContent = (topics ?? []).filter(t => {
    const count = (t.content_items as { count: number }[])?.[0]?.count ?? 0
    return count === 0
  })

  if (!needsContent.length) return NextResponse.json({ generated: 0, message: 'All topics have content' })

  // Generate content for the first empty topic
  const topic = needsContent[0]

  // Get track info
  const { data: track } = await supabase
    .from('learning_tracks')
    .select('title, config')
    .eq('id', topic.track_id)
    .single()

  if (!track) return NextResponse.json({ error: 'Track not found' }, { status: 404 })

  const config = track.config as { difficulty?: string; custom_instructions?: string }

  const prompt = buildPrompt(
    topic.title,
    topic.description,
    track.title,
    config.difficulty ?? 'beginner',
    config.custom_instructions
  )

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 5000,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return NextResponse.json({ generated: 0 })

  let content: {
    flashcards?: Array<{ front: string; back: string; hint?: string }>
    quiz_questions?: Array<unknown>
    explainer?: unknown
    exercise?: {
      title: string
      scenario: string
      task: string
      hints: string[]
      sample_answer: string
    }
  }
  try {
    content = JSON.parse(jsonMatch[0])
  } catch {
    return NextResponse.json({ generated: 0 })
  }

  const items = []
  for (const card of content.flashcards ?? []) {
    items.push({ topic_id: topic.id, type: 'flashcard', content: card, difficulty: 2, is_ai_generated: true })
  }
  for (const q of content.quiz_questions ?? []) {
    items.push({ topic_id: topic.id, type: 'quiz', content: q, difficulty: 3, is_ai_generated: true })
  }
  if (content.explainer) {
    items.push({ topic_id: topic.id, type: 'explainer', content: content.explainer, difficulty: 2, is_ai_generated: true })
  }
  if (content.exercise) {
    items.push({ topic_id: topic.id, type: 'exercise', content: content.exercise, difficulty: 4, is_ai_generated: true })
  }

  if (!items.length) return NextResponse.json({ generated: 0 })

  const { data: inserted, error } = await supabase.from('content_items').insert(items).select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ generated: inserted?.length ?? 0, topic_title: topic.title })
}

function buildPrompt(
  topicTitle: string,
  topicDescription: string,
  trackTitle: string,
  difficulty: string,
  customInstructions?: string
): string {
  return `Generate comprehensive learning content for the topic "${topicTitle}" from the "${trackTitle}" curriculum.

Topic description: ${topicDescription}
Difficulty: ${difficulty}
${customInstructions ? `Focus: ${customInstructions}` : ''}

Respond with ONLY valid JSON:
{
  "flashcards": [
    {"front": "question", "back": "answer", "hint": "optional hint"}
  ],
  "quiz_questions": [
    {
      "question": "...",
      "type": "multiple_choice",
      "options": [
        {"text": "A", "is_correct": true, "explanation": "why"},
        {"text": "B", "is_correct": false, "explanation": "why"},
        {"text": "C", "is_correct": false, "explanation": "why"},
        {"text": "D", "is_correct": false, "explanation": "why"}
      ],
      "explanation": "overall explanation"
    }
  ],
  "explainer": {
    "title": "...",
    "key_takeaway": "...",
    "body": "400-600 word explanation...",
    "in_practice": "real-world example...",
    "test_yourself": "question to test understanding"
  },
  "exercise": {
    "title": "Practical Scenario",
    "scenario": "realistic scenario the learner must work through...",
    "task": "specific thing they should do or answer",
    "hints": ["hint 1", "hint 2"],
    "sample_answer": "what a strong answer looks like"
  }
}

Generate: 6-8 flashcards, 4-5 quiz questions, 1 explainer, 1 exercise.`
}
