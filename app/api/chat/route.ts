import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { anthropic, MODEL } from '@/lib/anthropic'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { messages, session_id, track_id } = body

  if (!messages?.length) {
    return NextResponse.json({ error: 'Messages required' }, { status: 400 })
  }

  // Build system prompt with user context
  let systemPrompt = `You are a personal learning tutor helping a busy person learn effectively in short sessions.

Be conversational, encouraging, and concise — this is a mobile app. Keep responses under 300 words unless the user asks for depth.
Use bullet points and short paragraphs. Use real-world analogies and examples. Connect new concepts to things they've already learned.

If the user seems confused, break it down further. If they seem bored or advanced, challenge them.
You can quiz them, explain concepts, give examples, or discuss real-world applications.`

  // Add track context if available
  if (track_id) {
    const { data: track } = await supabase
      .from('learning_tracks')
      .select('title, description, config')
      .eq('id', track_id)
      .eq('user_id', user.id)
      .single()

    if (track) {
      systemPrompt += `\n\nCurrent learning track: "${track.title}"
Description: ${track.description}
Difficulty level: ${(track.config as { difficulty?: string })?.difficulty ?? 'beginner'}`

      if ((track.config as { custom_instructions?: string })?.custom_instructions) {
        systemPrompt += `\nSpecial focus: ${(track.config as { custom_instructions?: string }).custom_instructions}`
      }
    }

    // Add progress context
    const { data: masteredItems } = await supabase
      .from('user_progress')
      .select(`
        content_items(
          type,
          content,
          topics(title)
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'mastered')
      .limit(10)

    if (masteredItems?.length) {
      const masteredTopics = [...new Set(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        masteredItems.map((p: any) =>
          p.content_items?.topics?.title ?? p.content_items?.topics?.[0]?.title
        ).filter(Boolean)
      )]
      if (masteredTopics.length) {
        systemPrompt += `\n\nTopics the user has mastered: ${masteredTopics.join(', ')}`
      }
    }
  } else {
    // Add all active tracks
    const { data: tracks } = await supabase
      .from('learning_tracks')
      .select('title, description')
      .eq('user_id', user.id)
      .eq('status', 'active')

    if (tracks?.length) {
      systemPrompt += `\n\nUser's active learning tracks:\n${tracks.map(t => `- ${t.title}: ${t.description}`).join('\n')}`
    }
  }

  // Handle or create session
  let sessionId = session_id
  if (!sessionId) {
    const { data: session } = await supabase
      .from('chat_sessions')
      .insert({
        user_id: user.id,
        track_id: track_id ?? null,
        messages: []
      })
      .select('id')
      .single()
    sessionId = session?.id
  }

  // Stream the response
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const anthropicStream = anthropic.messages.stream({
          model: MODEL,
          max_tokens: 1024,
          system: systemPrompt,
          messages: messages.map((m: { role: string; content: string }) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content
          }))
        })

        let fullResponse = ''

        for await (const chunk of anthropicStream) {
          if (
            chunk.type === 'content_block_delta' &&
            chunk.delta.type === 'text_delta'
          ) {
            fullResponse += chunk.delta.text
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`)
            )
          }
        }

        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
        controller.close()

        // Persist the full conversation
        if (sessionId) {
          const allMessages = [
            ...messages,
            { role: 'assistant', content: fullResponse, timestamp: new Date().toISOString() }
          ]
          await supabase
            .from('chat_sessions')
            .update({ messages: allMessages, updated_at: new Date().toISOString() })
            .eq('id', sessionId)
        }
      } catch (err) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ error: 'Stream error' })}\n\n`)
        )
        controller.close()
        console.error('Chat stream error:', err)
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      ...(sessionId ? { 'x-session-id': sessionId } : {})
    }
  })
}
