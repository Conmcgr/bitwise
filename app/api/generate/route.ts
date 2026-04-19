import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL, generateWithRetry } from '@/lib/anthropic'
import type { GenerateRequest } from '@/types'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body: GenerateRequest & { type?: 'simpler' | 'deeper'; item_id?: string } = await request.json()
  const { track_id, topic_id, topic_title, track_title, skill_level, custom_instructions } = body

  // Verify track ownership
  const { data: track } = await supabase
    .from('learning_tracks')
    .select('id')
    .eq('id', track_id)
    .eq('user_id', user.id)
    .single()

  if (!track) return NextResponse.json({ error: 'Track not found' }, { status: 404 })

  // If regenerating an explainer at different difficulty
  if (body.type && body.item_id) {
    return regenerateExplainer(supabase, body.item_id, body.type, topic_title, track_title, skill_level)
  }

  // Check how many content items already exist for this topic
  const { data: existing } = await supabase
    .from('content_items')
    .select('id')
    .eq('topic_id', topic_id)

  if ((existing?.length ?? 0) >= 20) {
    return NextResponse.json({ message: 'Topic already has sufficient content' })
  }

  const prompt = buildContentPrompt(topic_title, track_title, skill_level, custom_instructions)

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 4000,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return NextResponse.json({ error: 'Failed to parse AI response' }, { status: 500 })

  let content
  try {
    content = JSON.parse(jsonMatch[0])
  } catch {
    return NextResponse.json({ error: 'Invalid JSON from AI' }, { status: 500 })
  }

  const items = []

  for (const card of content.flashcards ?? []) {
    items.push({ topic_id, type: 'flashcard', content: card, difficulty: 2, is_ai_generated: true })
  }
  for (const q of content.quiz_questions ?? []) {
    items.push({ topic_id, type: 'quiz', content: q, difficulty: 3, is_ai_generated: true })
  }
  if (content.explainer) {
    items.push({ topic_id, type: 'explainer', content: content.explainer, difficulty: 2, is_ai_generated: true })
  }

  if (!items.length) return NextResponse.json({ message: 'No content generated' })

  const { data: inserted, error } = await supabase
    .from('content_items')
    .insert(items)
    .select()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ inserted: inserted?.length ?? 0 })
}

async function regenerateExplainer(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  itemId: string,
  direction: 'simpler' | 'deeper',
  topicTitle: string,
  trackTitle: string,
  skillLevel: string
) {
  const { data: existing } = await supabase
    .from('content_items')
    .select('content, difficulty')
    .eq('id', itemId)
    .single()

  if (!existing) return NextResponse.json({ error: 'Item not found' }, { status: 404 })

  const currentLevel = existing.difficulty ?? 2
  const newLevel = direction === 'simpler' ? Math.max(1, currentLevel - 1) : Math.min(5, currentLevel + 1)

  const prompt = `Rewrite this learning explainer about "${topicTitle}" (from the "${trackTitle}" curriculum) to be ${direction === 'simpler' ? 'simpler and more accessible' : 'more detailed and advanced'}.

Current content: ${JSON.stringify(existing.content)}

Return ONLY valid JSON with the same structure:
{
  "title": "...",
  "key_takeaway": "...",
  "body": "...",
  "in_practice": "...",
  "test_yourself": "..."
}`

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return NextResponse.json({ error: 'Failed to parse' }, { status: 500 })

  const newContent = JSON.parse(jsonMatch[0])

  const { data, error } = await supabase
    .from('content_items')
    .update({ content: newContent, difficulty: newLevel })
    .eq('id', itemId)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

function buildContentPrompt(
  topicTitle: string,
  trackTitle: string,
  skillLevel: string,
  customInstructions?: string
): string {
  return `You are an expert educator creating learning content about "${topicTitle}" as part of a "${trackTitle}" curriculum.

Skill level: ${skillLevel}
${customInstructions ? `Special focus: ${customInstructions}` : ''}

Generate comprehensive learning content. Respond with ONLY valid JSON:

{
  "flashcards": [
    {
      "front": "Term or concept question",
      "back": "Clear, concise answer",
      "hint": "optional memory hint or etymology"
    }
  ],
  "quiz_questions": [
    {
      "question": "Question text",
      "type": "multiple_choice",
      "options": [
        {"text": "Option A", "is_correct": true, "explanation": "Why correct"},
        {"text": "Option B", "is_correct": false, "explanation": "Why wrong"},
        {"text": "Option C", "is_correct": false, "explanation": "Why wrong"},
        {"text": "Option D", "is_correct": false, "explanation": "Why wrong"}
      ],
      "explanation": "Overall explanation"
    }
  ],
  "explainer": {
    "title": "Descriptive title",
    "key_takeaway": "The single most important insight (1-2 sentences)",
    "body": "400-600 word explanation with examples and clear prose",
    "in_practice": "Concrete real-world example or scenario",
    "test_yourself": "A thought-provoking question testing understanding"
  }
}

Generate: 6-8 flashcards, 4-5 quiz questions, 1 explainer. Make it practical and example-rich.`
}
