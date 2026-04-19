'use client'

import { useEffect, useState, useCallback } from 'react'
import { Loader2, Newspaper, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ArticleCard } from '@/components/news/article-card'
import type { LearningTrack } from '@/types'

interface Article {
  id: string
  title: string
  source: string
  url: string
  summary: string
  topic_tags: string[]
  key_takeaways: string[]
  published_at: string
  scraped_at: string
  relevance: number
}

export default function NewsPage() {
  const [articles, setArticles] = useState<Article[]>([])
  const [tracks, setTracks] = useState<LearningTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [triggering, setTriggering] = useState(false)
  const [activeFilter, setActiveFilter] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '30' })
      if (activeFilter) params.set('track_id', activeFilter)

      const [articlesRes, tracksRes] = await Promise.all([
        fetch(`/api/articles?${params}`).then(r => r.json()),
        fetch('/api/tracks').then(r => r.json())
      ])
      setArticles(Array.isArray(articlesRes) ? articlesRes : [])
      setTracks(Array.isArray(tracksRes) ? tracksRes : [])
    } catch (err) {
      console.error('Failed to load news:', err)
    } finally {
      setLoading(false)
    }
  }, [activeFilter])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function triggerScrape() {
    setTriggering(true)
    try {
      await fetch('/api/cron/scrape-news', {
        headers: {
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_CRON_SECRET ?? ''}`
        }
      })
      await loadData()
    } finally {
      setTriggering(false)
    }
  }

  const trackOptions = tracks.map(t => ({ id: t.id, title: t.title, icon: t.icon }))

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto scrollbar-hide">
      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-zinc-100">News Feed</h1>
          <button
            onClick={loadData}
            className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Track filter */}
        {tracks.length > 1 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            <button
              onClick={() => setActiveFilter(null)}
              className={`flex-none px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                !activeFilter
                  ? 'bg-violet-600 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All
            </button>
            {tracks.map(track => (
              <button
                key={track.id}
                onClick={() => setActiveFilter(track.id === activeFilter ? null : track.id)}
                className={`flex-none px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  activeFilter === track.id
                    ? 'bg-violet-600 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {track.icon} {track.title}
              </button>
            ))}
          </div>
        )}

        {/* Empty state */}
        {articles.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center">
              <Newspaper className="w-8 h-8 text-zinc-500" />
            </div>
            <div>
              <p className="font-semibold text-zinc-100">No articles yet</p>
              <p className="text-sm text-zinc-500 mt-1">
                The news scraper runs every 6 hours automatically.
                <br />
                You can trigger it manually below.
              </p>
            </div>
            <Button onClick={triggerScrape} disabled={triggering} variant="secondary">
              {triggering ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Fetch articles now
            </Button>
          </div>
        )}

        {/* Article list */}
        {articles.length > 0 && (
          <div className="space-y-3">
            {articles.map(article => (
              <ArticleCard
                key={article.id}
                article={article}
                tracks={trackOptions}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
