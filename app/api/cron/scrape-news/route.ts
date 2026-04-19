import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { anthropic, MODEL, generateWithRetry } from '@/lib/anthropic'
import { fetchFeed, FEED_SOURCES, type FeedItem } from '@/lib/rss'

export const maxDuration = 60

export async function GET(request: Request) {
  // Verify cron secret
  const auth = request.headers.get('authorization')
  const expected = `Bearer ${process.env.CRON_SECRET}`
  if (!process.env.CRON_SECRET || auth !== expected) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = await createServiceClient()
  let totalInserted = 0
  let totalSkipped = 0

  // Fetch all feeds in parallel
  const feedResults = await Promise.allSettled(
    FEED_SOURCES.map(source => fetchFeed(source).then(items => ({ source, items })))
  )

  for (const result of feedResults) {
    if (result.status !== 'fulfilled') continue
    const { source, items } = result.value

    for (const item of items) {
      // Skip if already in DB
      const { data: existing } = await supabase
        .from('scraped_articles')
        .select('id')
        .eq('url', item.url)
        .single()

      if (existing) {
        totalSkipped++
        continue
      }

      // Skip items with no meaningful description
      if (!item.description || item.description.length < 50) {
        totalSkipped++
        continue
      }

      try {
        const processed = await processArticle(item, source.tags)
        if (!processed) continue

        const { error } = await supabase.from('scraped_articles').insert({
          url: item.url,
          title: item.title,
          source: item.source,
          content: item.description,
          summary: processed.summary,
          topic_tags: [...new Set([...source.tags, ...processed.topic_tags])],
          key_takeaways: processed.key_takeaways,
          flashcard_candidates: processed.flashcard_candidates,
          quiz_questions: processed.quiz_questions,
          relevant_tracks: [],
          published_at: new Date(item.publishedAt).toISOString(),
          is_processed: true
        })

        if (!error) totalInserted++
      } catch (err) {
        console.error(`Failed to process article "${item.title}":`, err)
      }

      // Small delay between Claude calls to avoid rate limits
      await new Promise(r => setTimeout(r, 500))
    }
  }

  return NextResponse.json({ inserted: totalInserted, skipped: totalSkipped })
}

async function processArticle(item: FeedItem, sourceTags: string[]) {
  const prompt = `Analyze this article and generate learning content. Respond with ONLY valid JSON.

Article title: ${item.title}
Source: ${item.source}
Excerpt: ${item.description}

{
  "summary": "2-3 sentence summary of the key points",
  "key_takeaways": ["takeaway 1", "takeaway 2", "takeaway 3"],
  "topic_tags": ["tag1", "tag2"],
  "relevance_score": 0.8,
  "flashcard_candidates": [
    {"front": "question about key concept", "back": "answer"},
    {"front": "question about key concept", "back": "answer"}
  ],
  "quiz_questions": [
    {
      "question": "question text",
      "type": "multiple_choice",
      "options": [
        {"text": "option A", "is_correct": true, "explanation": "why correct"},
        {"text": "option B", "is_correct": false, "explanation": "why wrong"},
        {"text": "option C", "is_correct": false, "explanation": "why wrong"},
        {"text": "option D", "is_correct": false, "explanation": "why wrong"}
      ],
      "explanation": "overall explanation"
    }
  ]
}

Requirements:
- topic_tags: 2-4 specific topic tags from this list that apply: venture capital, startups, fundraising, artificial intelligence, machine learning, technology, fintech, product, engineering, business, investing
- flashcard_candidates: 2-3 cards covering the most important concepts
- quiz_questions: 1-2 questions testing comprehension
- Only include content if the article has substantive educational value`

  const response = await generateWithRetry(() =>
    anthropic.messages.create({
      model: MODEL,
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    })
  )

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return null

  try {
    return JSON.parse(jsonMatch[0])
  } catch {
    return null
  }
}
