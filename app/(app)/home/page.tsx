'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  Flame, BookOpen, MessageCircle, Zap,
  TrendingUp, RotateCcw, ChevronRight, Plus, Loader2,
  Newspaper, Sparkles, ArrowRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { TrackMini } from '@/components/tracks/track-card'
import { ArticleCard } from '@/components/news/article-card'
import type { LearningTrack, QueueItem, UserStats } from '@/types'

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

interface Suggestion {
  title: string
  description: string
  track_id?: string | null
  track_title?: string
  icon?: string
  reason?: string
}

export default function HomePage() {
  const [stats, setStats] = useState<UserStats | null>(null)
  const [tracks, setTracks] = useState<LearningTrack[]>([])
  const [queue, setQueue] = useState<QueueItem[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [suggestions, setSuggestions] = useState<{
    topic_suggestions: Suggestion[]
    track_suggestions: Suggestion[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [statsRes, tracksRes, queueRes, articlesRes] = await Promise.all([
        fetch('/api/stats').then(r => r.json()),
        fetch('/api/tracks').then(r => r.json()),
        fetch('/api/queue?limit=5').then(r => r.json()),
        fetch('/api/articles?limit=3').then(r => r.json())
      ])
      setStats(statsRes)
      setTracks(Array.isArray(tracksRes) ? tracksRes : [])
      setQueue(Array.isArray(queueRes) ? queueRes : [])
      setArticles(Array.isArray(articlesRes) ? articlesRes : [])
    } catch (err) {
      console.error('Failed to load home data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  // Load suggestions lazily after initial paint
  const loadSuggestions = useCallback(async () => {
    try {
      const res = await fetch('/api/suggestions')
      if (res.ok) setSuggestions(await res.json())
    } catch {
      // Non-critical
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!loading && tracks.length > 0) {
      loadSuggestions()
    }
  }, [loading, tracks.length, loadSuggestions])

  const activeTrack = tracks.find(t => t.id === activeTrackId) ?? tracks[0]
  const trackOptions = tracks.map(t => ({ id: t.id, title: t.title, icon: t.icon }))
  const hasSuggestions =
    (suggestions?.topic_suggestions?.length ?? 0) > 0 ||
    (suggestions?.track_suggestions?.length ?? 0) > 0

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto scrollbar-hide">
      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-zinc-100">Today</h1>
            <p className="text-sm text-zinc-500">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
          </div>
          {stats && stats.streak_count > 0 && (
            <div className="flex items-center gap-1.5 bg-amber-950/50 border border-amber-800/50 rounded-xl px-3 py-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-semibold text-amber-300">{stats.streak_count}</span>
            </div>
          )}
        </div>

        {/* Stats row */}
        {stats && (
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-zinc-100">{stats.items_today}</p>
              <p className="text-xs text-zinc-500 mt-0.5">Today</p>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-zinc-100">{stats.total_mastered}</p>
              <p className="text-xs text-zinc-500 mt-0.5">Mastered</p>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-violet-400">{stats.review_due_count}</p>
              <p className="text-xs text-zinc-500 mt-0.5">Due now</p>
            </div>
          </div>
        )}

        {/* Track switcher */}
        {tracks.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Tracks</h2>
              <Link href="/tracks/new" className="text-xs text-violet-400 hover:text-violet-300 flex items-center gap-1">
                <Plus className="w-3 h-3" /> New
              </Link>
            </div>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {tracks.map(track => (
                <TrackMini
                  key={track.id}
                  track={track}
                  isActive={track.id === activeTrack?.id}
                  onClick={() => setActiveTrackId(track.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Continue learning */}
        {activeTrack && (
          <Link href={`/learn?track_id=${activeTrack.id}`}>
            <Card className="overflow-hidden hover:border-zinc-700 transition-colors active:scale-[0.99]">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{activeTrack.icon}</span>
                    <div>
                      <p className="text-xs text-zinc-500">Continue</p>
                      <p className="font-semibold text-zinc-100">{activeTrack.title}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-600" />
                </div>
                <Progress value={activeTrack.progress_pct ?? 0} />
                <p className="text-xs text-zinc-500 mt-1.5">
                  {Math.round(activeTrack.progress_pct ?? 0)}% complete
                  {stats?.review_due_count ? ` · ${stats.review_due_count} due for review` : ''}
                </p>
              </CardContent>
            </Card>
          </Link>
        )}

        {/* Suggested queue */}
        {queue.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">Up Next</h2>
            <div className="space-y-2">
              {queue.slice(0, 5).map((item, i) => (
                <Link key={item.id} href={`/learn?item_id=${item.id}`}>
                  <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-xl p-3 hover:border-zinc-700 transition-colors active:scale-[0.99]">
                    <div className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center flex-none">
                      {item.type === 'flashcard' && <RotateCcw className="w-4 h-4 text-zinc-400" />}
                      {item.type === 'quiz' && <Zap className="w-4 h-4 text-amber-400" />}
                      {item.type === 'explainer' && <BookOpen className="w-4 h-4 text-violet-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-zinc-200 truncate">
                        {item.type === 'flashcard' && (item.content as { front: string }).front}
                        {item.type === 'quiz' && (item.content as { question: string }).question}
                        {item.type === 'explainer' && (item.content as { title: string }).title}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-zinc-600">{item.track?.icon}</span>
                        <span className="text-[10px] text-zinc-600">{item.track?.title}</span>
                        {item.progress?.status === 'unseen' && (
                          <Badge variant="default" className="text-[9px] py-0 px-1.5">New</Badge>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-zinc-600 flex-none">#{i + 1}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* AI Suggestions */}
        {hasSuggestions && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">Suggested for You</h2>
            </div>
            <div className="space-y-2">
              {suggestions?.topic_suggestions?.slice(0, 2).map((s, i) => (
                <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-xl p-3">
                  <p className="text-sm font-medium text-zinc-100">{s.title}</p>
                  <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">{s.description}</p>
                  {s.track_title && (
                    <p className="text-[10px] text-violet-400 mt-1.5">→ {s.track_title}</p>
                  )}
                </div>
              ))}
              {suggestions?.track_suggestions?.slice(0, 1).map((s, i) => (
                <Link key={i} href={`/tracks/new`}>
                  <div className="bg-violet-950/30 border border-violet-800/40 rounded-xl p-3 hover:border-violet-700/60 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{s.icon ?? '📚'}</span>
                        <p className="text-sm font-medium text-zinc-100">{s.title}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-violet-400" />
                    </div>
                    <p className="text-xs text-zinc-500 mt-1 leading-relaxed">{s.reason}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Recent News */}
        {articles.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Newspaper className="w-3.5 h-3.5 text-zinc-400" />
                <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">In the News</h2>
              </div>
              <Link href="/news" className="text-xs text-violet-400 hover:text-violet-300">
                See all
              </Link>
            </div>
            <div className="space-y-2">
              {articles.slice(0, 2).map(article => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  tracks={trackOptions}
                />
              ))}
            </div>
          </div>
        )}

        {/* Quick actions */}
        <div>
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/learn">
              <button className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-left hover:border-zinc-700 transition-colors active:scale-[0.99]">
                <RotateCcw className="w-5 h-5 text-violet-400 mb-2" />
                <p className="text-sm font-medium text-zinc-100">Review Cards</p>
                <p className="text-xs text-zinc-500 mt-0.5">Spaced repetition queue</p>
              </button>
            </Link>
            <Link href="/learn?type=quiz">
              <button className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-left hover:border-zinc-700 transition-colors active:scale-[0.99]">
                <Zap className="w-5 h-5 text-amber-400 mb-2" />
                <p className="text-sm font-medium text-zinc-100">Quiz Me</p>
                <p className="text-xs text-zinc-500 mt-0.5">Test your knowledge</p>
              </button>
            </Link>
            <Link href="/chat">
              <button className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-left hover:border-zinc-700 transition-colors active:scale-[0.99]">
                <MessageCircle className="w-5 h-5 text-emerald-400 mb-2" />
                <p className="text-sm font-medium text-zinc-100">Chat Tutor</p>
                <p className="text-xs text-zinc-500 mt-0.5">Ask anything</p>
              </button>
            </Link>
            <Link href="/tracks/new">
              <button className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-left hover:border-zinc-700 transition-colors active:scale-[0.99]">
                <TrendingUp className="w-5 h-5 text-blue-400 mb-2" />
                <p className="text-sm font-medium text-zinc-100">New Track</p>
                <p className="text-xs text-zinc-500 mt-0.5">Start learning something</p>
              </button>
            </Link>
          </div>
        </div>

        {/* Empty state */}
        {tracks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-violet-950 border border-violet-800 flex items-center justify-center text-3xl">
              📚
            </div>
            <div>
              <p className="font-semibold text-zinc-100">Nothing here yet</p>
              <p className="text-sm text-zinc-500 mt-1">Create your first learning track to get started</p>
            </div>
            <Link href="/tracks/new">
              <Button>Create a track</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
