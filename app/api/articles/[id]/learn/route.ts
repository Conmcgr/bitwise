import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL, generateWithRetry } from '@/lib/anthropic'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { track_id, topic_id } = body

  // Get the article
  const { data: article, error: articleError } = await supabase
    .from('scraped_articles')
    .select('*')
    .eq('id', id)
    .single()

  if (articleError || !article) {
    return NextResponse.json({ error: 'Article not found' }, { status: 404 })
  }

  // Use pre-generated content if available, otherwise generate fresh
  let flashcards = article.flashcard_candidates ?? []
  let quizzes = article.quiz_questions ?? []

  if (!flashcards.length || !quizzes.length) {
    const prompt = `Generate learning content from this article.

Title: ${article.title}
Source: ${article.source}
Summary: ${article.summary}
Key takeaways: ${(article.key_takeaways as string[]).join(', ')}

Respond with ONLY valid JSON:
{
  "flashcards": [
    {"front": "concept question", "back": "clear answer"},
    {"front": "concept question", "back": "clear answer"},
    {"front": "concept question", "back": "clear answer"}
  ],
  "quiz_questions": [
    {
      "question": "question text",
      "type": "multiple_choice",
      "options": [
        {"text": "A", "is_correct": true, "explanation": "why"},
        {"text": "B", "is_correct": false, "explanation": "why"},
        {"text": "C", "is_correct": false, "explanation": "why"},
        {"text": "D", "is_correct": false, "explanation": "why"}
      ],
      "explanation": "overall explanation"
    }
  ]
}`

    const response = await generateWithRetry(() =>
      anthropic.messages.create({
        model: MODEL,
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      })
    )

    const text = response.content[0].type === 'text' ? response.content[0].text : ''
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0])
        flashcards = parsed.flashcards ?? []
        quizzes = parsed.quiz_questions ?? []
      } catch {
        // Fall through with empty arrays
      }
    }
  }

  if (!flashcards.length && !quizzes.length) {
    return NextResponse.json({ error: 'Could not generate content from this article' }, { status: 422 })
  }

  // We need a topic to attach content items to. If no topic_id provided, find/create one.
  let targetTopicId = topic_id

  if (!targetTopicId && track_id) {
    // Find an "Articles" topic in the track, or create one
    const { data: existingTopic } = await supabase
      .from('topics')
      .select('id')
      .eq('track_id', track_id)
      .ilike('title', '%article%')
      .limit(1)
      .single()

    if (existingTopic) {
      targetTopicId = existingTopic.id
    } else {
      const { data: newTopic } = await supabase
        .from('topics')
        .insert({
          track_id,
          title: 'From Articles',
          description: 'Content generated from news articles and blog posts',
          order_index: 999
        })
        .select('id')
        .single()
      targetTopicId = newTopic?.id
    }
  }

  if (!targetTopicId) {
    return NextResponse.json({ error: 'track_id or topic_id required' }, { status: 400 })
  }

  // Insert content items
  const items = [
    ...flashcards.map((c: { front: string; back: string; hint?: string }) => ({
      topic_id: targetTopicId,
      type: 'flashcard' as const,
      content: c,
      difficulty: 2,
      source_url: article.url,
      is_ai_generated: true
    })),
    ...quizzes.map((q: unknown) => ({
      topic_id: targetTopicId,
      type: 'quiz' as const,
      content: q,
      difficulty: 3,
      source_url: article.url,
      is_ai_generated: true
    })),
    // Also create an article_summary item
    {
      topic_id: targetTopicId,
      type: 'article_summary' as const,
      content: {
        title: article.title,
        source: article.source,
        url: article.url,
        summary: article.summary,
        key_takeaways: article.key_takeaways
      },
      difficulty: 1,
      source_url: article.url,
      is_ai_generated: true
    }
  ]

  const { data: inserted, error } = await supabase
    .from('content_items')
    .insert(items)
    .select('id')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    topic_id: targetTopicId,
    inserted: inserted?.length ?? 0,
    flashcard_count: flashcards.length,
    quiz_count: quizzes.length
  })
}
