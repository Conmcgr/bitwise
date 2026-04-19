import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL, generateWithRetry } from '@/lib/anthropic'
import type { CurriculumTopic } from '@/types'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: tracks, error } = await supabase
    .from('learning_tracks')
    .select(`
      *,
      topics(count)
    `)
    .eq('user_id', user.id)
    .in('status', ['active', 'paused'])
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Compute progress for each track
  const tracksWithProgress = await Promise.all(
    (tracks ?? []).map(async track => {
      const topicIds = await supabase
        .from('topics')
        .select('id')
        .eq('track_id', track.id)

      if (!topicIds.data?.length) return { ...track, progress_pct: 0, topic_count: 0, mastered_count: 0 }

      const ids = topicIds.data.map(t => t.id)
      const contentRes = await supabase
        .from('content_items')
        .select('id, topic_id')
        .in('topic_id', ids)

      const contentIds = (contentRes.data ?? []).map(c => c.id)
      if (!contentIds.length) return { ...track, progress_pct: 0, topic_count: ids.length, mastered_count: 0 }

      const progressRes = await supabase
        .from('user_progress')
        .select('content_item_id')
        .eq('user_id', user.id)
        .eq('status', 'mastered')
        .in('content_item_id', contentIds)

      const mastered = progressRes.data?.length ?? 0
      return {
        ...track,
        topic_count: ids.length,
        mastered_count: mastered,
        progress_pct: contentIds.length > 0 ? (mastered / contentIds.length) * 100 : 0
      }
    })
  )

  return NextResponse.json(tracksWithProgress)
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { title, description, icon, difficulty, custom_instructions, resource_urls } = body

  if (!title) return NextResponse.json({ error: 'Title required' }, { status: 400 })

  // 1. Create the track
  const { data: track, error: trackError } = await supabase
    .from('learning_tracks')
    .insert({
      user_id: user.id,
      title,
      description: description ?? '',
      icon: icon ?? '📚',
      config: {
        difficulty: difficulty ?? 'beginner',
        focus_areas: [],
        custom_instructions: custom_instructions ?? ''
      }
    })
    .select()
    .single()

  if (trackError) return NextResponse.json({ error: trackError.message }, { status: 500 })

  // 2. Generate curriculum in the background (fire and forget)
  generateCurriculum(track.id, title, description ?? '', difficulty ?? 'beginner', custom_instructions, resource_urls).catch(console.error)

  return NextResponse.json(track, { status: 201 })
}

async function generateCurriculum(
  trackId: string,
  title: string,
  description: string,
  difficulty: string,
  customInstructions?: string,
  resourceUrls?: string[]
) {
  const supabase = await createClient()

  const prompt = `You are a learning curriculum designer. Create a comprehensive curriculum for someone wanting to learn about: "${title}".

Description: ${description}
Difficulty level: ${difficulty}
${customInstructions ? `Special focus: ${customInstructions}` : ''}
${resourceUrls?.length ? `Reference resources: ${resourceUrls.join(', ')}` : ''}

Generate a structured curriculum with 6-10 topics in logical learning order.

Respond with ONLY valid JSON in this exact format:
{
  "topics": [
    {
      "title": "Topic Title",
      "description": "2-3 sentence description of what this topic covers",
      "order_index": 0
    }
  ]
}

Requirements:
- Topics should build on each other logically
- Each topic should be digestible in 1-3 study sessions
- Start with fundamentals, progress to advanced concepts
- Use clear, descriptive titles
- order_index starts at 0`

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''

  let curriculum: { topics: CurriculumTopic[] }
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    curriculum = JSON.parse(jsonMatch?.[0] ?? '{}')
  } catch {
    console.error('Failed to parse curriculum JSON')
    return
  }

  // 3. Insert topics
  const topics = curriculum.topics ?? []
  if (!topics.length) return

  const { data: insertedTopics, error } = await supabase
    .from('topics')
    .insert(
      topics.map(t => ({
        track_id: trackId,
        title: t.title,
        description: t.description,
        order_index: t.order_index
      }))
    )
    .select()

  if (error) {
    console.error('Failed to insert topics:', error)
    return
  }

  // 4. Generate content for the first 3 topics immediately
  const firstTopics = (insertedTopics ?? []).slice(0, 3)
  for (const topic of firstTopics) {
    await generateTopicContent(trackId, topic.id, topic.title, topic.description, title, difficulty, customInstructions).catch(console.error)
  }
}

async function generateTopicContent(
  trackId: string,
  topicId: string,
  topicTitle: string,
  topicDescription: string,
  trackTitle: string,
  difficulty: string,
  customInstructions?: string
) {
  const supabase = await createClient()

  const prompt = `You are an expert educator creating learning content about "${topicTitle}" as part of a "${trackTitle}" curriculum.

Topic description: ${topicDescription}
Difficulty: ${difficulty}
${customInstructions ? `Special focus: ${customInstructions}` : ''}

Generate comprehensive learning content for this topic. Respond with ONLY valid JSON:

{
  "flashcards": [
    {
      "front": "Term or concept question",
      "back": "Clear, concise definition or answer",
      "hint": "optional memory hint"
    }
  ],
  "quiz_questions": [
    {
      "question": "Question text",
      "type": "multiple_choice",
      "options": [
        {"text": "Option A", "is_correct": true, "explanation": "Why this is correct"},
        {"text": "Option B", "is_correct": false, "explanation": "Why this is wrong"},
        {"text": "Option C", "is_correct": false, "explanation": "Why this is wrong"},
        {"text": "Option D", "is_correct": false, "explanation": "Why this is wrong"}
      ],
      "explanation": "Overall explanation of the answer"
    }
  ],
  "explainer": {
    "title": "Descriptive title for the explainer article",
    "key_takeaway": "The single most important thing to understand about this topic (1-2 sentences)",
    "body": "300-500 word explanation of the topic with clear, engaging prose. Use examples. Can include multiple paragraphs.",
    "in_practice": "A concrete real-world example or scenario that illustrates how this works in practice",
    "test_yourself": "A thought-provoking question the learner should be able to answer after reading this"
  }
}

Requirements:
- 6-8 flashcards covering key terms and concepts
- 4-6 quiz questions at varying difficulty
- 1 explainer article
- Make content practical and example-rich
- Content should be appropriate for ${difficulty} level`

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 4000,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''

  let content: {
    flashcards?: Array<{ front: string; back: string; hint?: string }>
    quiz_questions?: Array<{
      question: string
      type: string
      options: Array<{ text: string; is_correct: boolean; explanation: string }>
      explanation: string
    }>
    explainer?: {
      title: string
      key_takeaway: string
      body: string
      in_practice: string
      test_yourself: string
    }
  }

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    content = JSON.parse(jsonMatch?.[0] ?? '{}')
  } catch {
    console.error('Failed to parse content JSON')
    return
  }

  const itemsToInsert = []

  // Flashcards
  for (const card of content.flashcards ?? []) {
    itemsToInsert.push({
      topic_id: topicId,
      type: 'flashcard',
      content: card,
      difficulty: 2,
      is_ai_generated: true
    })
  }

  // Quiz questions
  for (const q of content.quiz_questions ?? []) {
    itemsToInsert.push({
      topic_id: topicId,
      type: 'quiz',
      content: q,
      difficulty: 3,
      is_ai_generated: true
    })
  }

  // Explainer
  if (content.explainer) {
    itemsToInsert.push({
      topic_id: topicId,
      type: 'explainer',
      content: content.explainer,
      difficulty: 2,
      is_ai_generated: true
    })
  }

  if (itemsToInsert.length > 0) {
    const { error } = await supabase.from('content_items').insert(itemsToInsert)
    if (error) console.error('Failed to insert content items:', error)
  }
}
