'use client'

import { ExternalLink, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { TTSButton } from '@/components/ui/tts-button'
import type { ContentItem } from '@/types'

interface ArticleSummaryContent {
  title: string
  source: string
  url: string
  summary: string
  key_takeaways: string[]
}

interface ArticleSummaryProps {
  item: ContentItem
  onComplete: () => void
  queuePosition?: string
}

export function ArticleSummary({ item, onComplete, queuePosition }: ArticleSummaryProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const content = item.content as any as ArticleSummaryContent

  const readText = [
    content.title,
    `From ${content.source}.`,
    content.summary,
    'Key takeaways:',
    ...(content.key_takeaways ?? [])
  ].join(' ')

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          {item.track && (
            <Badge variant="secondary">{item.track.icon} {item.track.title}</Badge>
          )}
          <Badge variant="secondary">Article</Badge>
        </div>
        {queuePosition && <span className="text-xs text-zinc-500">{queuePosition}</span>}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs text-zinc-500">{content.source}</span>
          </div>
          <h2 className="text-xl font-bold text-zinc-100 leading-tight mb-3">
            {content.title}
          </h2>
          <p className="text-sm text-zinc-300 leading-relaxed">{content.summary}</p>
        </div>

        {content.key_takeaways?.length > 0 && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
            <p className="text-xs font-medium text-violet-400 uppercase tracking-wider mb-3">
              Key Takeaways
            </p>
            <ul className="space-y-2.5">
              {content.key_takeaways.map((t, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-zinc-300">
                  <span className="text-violet-400 flex-none font-bold mt-0.5">→</span>
                  <span className="leading-relaxed">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between">
          <TTSButton text={readText} />
          {content.url && (
            <a
              href={content.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-zinc-700 text-xs text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Read original
            </a>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4">
        <Button size="full" onClick={onComplete} className="gap-2">
          Done — Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
