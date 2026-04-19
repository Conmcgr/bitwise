'use client'

import { useState } from 'react'
import { ExternalLink, BookOpen, ChevronDown, ChevronUp, Loader2, Check } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TTSButton } from '@/components/ui/tts-button'
import { formatRelativeTime } from '@/lib/utils'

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
}

interface ArticleCardProps {
  article: Article
  tracks: Array<{ id: string; title: string; icon: string }>
  defaultExpanded?: boolean
}

export function ArticleCard({ article, tracks, defaultExpanded = false }: ArticleCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(
    tracks[0]?.id ?? null
  )
  const [learning, setLearning] = useState(false)
  const [learned, setLearned] = useState(false)
  const [error, setError] = useState('')

  async function handleLearnFromThis() {
    if (!selectedTrackId || learning || learned) return
    setLearning(true)
    setError('')

    try {
      const res = await fetch(`/api/articles/${article.id}/learn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track_id: selectedTrackId })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Failed to generate content')
      }

      setLearned(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLearning(false)
    }
  }

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
      {/* Header — always visible */}
      <button
        className="w-full text-left p-4 flex items-start gap-3"
        onClick={() => setExpanded(v => !v)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-zinc-500">{article.source}</span>
            <span className="text-[11px] text-zinc-700">·</span>
            <span className="text-[11px] text-zinc-600">
              {formatRelativeTime(article.published_at || article.scraped_at)}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-zinc-100 leading-snug line-clamp-2">
            {article.title}
          </h3>
          <p className="text-xs text-zinc-500 mt-1.5 line-clamp-2 leading-relaxed">
            {article.summary}
          </p>
          {article.topic_tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {article.topic_tags.slice(0, 3).map(tag => (
                <Badge key={tag} variant="secondary" className="text-[10px] py-0">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>
        <div className="flex-none text-zinc-600 mt-0.5">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-zinc-800 px-4 pb-4 pt-3 space-y-3">
          {/* Key takeaways */}
          {article.key_takeaways?.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider mb-2">
                Key Takeaways
              </p>
              <ul className="space-y-1.5">
                {article.key_takeaways.map((t, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-zinc-300">
                    <span className="text-violet-400 flex-none mt-0.5 text-xs">→</span>
                    <span className="leading-relaxed">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1 flex-wrap">
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-zinc-700 text-xs text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Read original
            </a>
            <TTSButton
              text={`${article.title}. ${article.summary}. ${(article.key_takeaways ?? []).join('. ')}`}
            />

            {tracks.length > 0 && (
              <div className="flex-1 flex gap-2">
                {tracks.length > 1 && (
                  <select
                    value={selectedTrackId ?? ''}
                    onChange={e => setSelectedTrackId(e.target.value)}
                    className="flex-1 h-9 rounded-xl border border-zinc-700 bg-zinc-800 text-xs text-zinc-300 px-2 focus:outline-none focus:ring-1 focus:ring-violet-500"
                  >
                    {tracks.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.icon} {t.title}
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  size="sm"
                  onClick={handleLearnFromThis}
                  disabled={learning || learned || !selectedTrackId}
                  variant={learned ? 'success' : 'default'}
                  className="flex-1 gap-1.5 h-9 text-xs"
                >
                  {learning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {learned && <Check className="w-3.5 h-3.5" />}
                  {!learning && !learned && <BookOpen className="w-3.5 h-3.5" />}
                  {learned ? 'Added to queue' : 'Learn from this'}
                </Button>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-400">{error}</p>
          )}
        </div>
      )}
    </div>
  )
}
