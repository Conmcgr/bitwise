import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { matchesTrack } from '@/lib/rss'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const limit = parseInt(searchParams.get('limit') ?? '20')
  const offset = parseInt(searchParams.get('offset') ?? '0')
  const trackId = searchParams.get('track_id')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Get user's active tracks for relevance filtering
  const { data: tracks } = await supabase
    .from('learning_tracks')
    .select('id, title, description')
    .eq('user_id', user.id)
    .eq('status', 'active')

  // Fetch recent processed articles
  let query = supabase
    .from('scraped_articles')
    .select('id, url, title, source, summary, topic_tags, key_takeaways, published_at, scraped_at')
    .eq('is_processed', true)
    .order('scraped_at', { ascending: false })
    .range(offset, offset + limit * 3 - 1) // Fetch 3x so we can filter

  const { data: articles, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  if (!articles?.length) return NextResponse.json([])

  const activeTracks = tracks ?? []

  // If track_id specified, filter by that track only
  const filterTracks = trackId
    ? activeTracks.filter(t => t.id === trackId)
    : activeTracks

  // Score articles by relevance to user's tracks
  const scored = articles
    .map(article => {
      const articleTags: string[] = article.topic_tags ?? []
      let maxRelevance = 0

      for (const track of filterTracks) {
        if (matchesTrack(articleTags, track.title, track.description)) {
          maxRelevance = 1
          break
        }
      }

      // If no tracks or no match, still show articles (general feed)
      if (!filterTracks.length) maxRelevance = 0.5

      return { ...article, relevance: maxRelevance }
    })
    .filter(a => filterTracks.length === 0 || a.relevance > 0)
    .sort((a, b) => {
      // Sort by relevance first, then recency
      if (b.relevance !== a.relevance) return b.relevance - a.relevance
      return new Date(b.scraped_at).getTime() - new Date(a.scraped_at).getTime()
    })
    .slice(0, limit)

  return NextResponse.json(scored)
}
