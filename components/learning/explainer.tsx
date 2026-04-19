'use client'

import { useState } from 'react'
import { Minus, Plus, ChevronRight, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { TTSButton } from '@/components/ui/tts-button'
import type { ContentItem, ExplainerContent } from '@/types'

interface ExplainerProps {
  item: ContentItem
  onComplete: () => void
  onRegenerate?: (level: 'simpler' | 'deeper') => Promise<void>
  queuePosition?: string
}

export function Explainer({ item, onComplete, onRegenerate, queuePosition }: ExplainerProps) {
  const [isRegenerating, setIsRegenerating] = useState<'simpler' | 'deeper' | null>(null)
  const [testRevealed, setTestRevealed] = useState(false)

  const content = item.content as ExplainerContent

  async function handleRegenerate(level: 'simpler' | 'deeper') {
    if (!onRegenerate || isRegenerating) return
    setIsRegenerating(level)
    try {
      await onRegenerate(level)
    } finally {
      setIsRegenerating(null)
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          {item.track && (
            <Badge variant="secondary">{item.track.icon} {item.track.title}</Badge>
          )}
          <Badge variant="default">Explainer</Badge>
        </div>
        {queuePosition && (
          <span className="text-xs text-zinc-500">{queuePosition}</span>
        )}
      </div>

      {/* Content — scrollable */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {/* Title + Takeaway */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2 mb-3">
            <h2 className="text-xl font-bold text-zinc-100 leading-tight flex-1">
              {content.title}
            </h2>
            <TTSButton text={`${content.title}. ${content.key_takeaway}. ${content.body}`} />
          </div>
          <div className="bg-violet-950/50 border border-violet-800/50 rounded-xl p-3">
            <p className="text-xs font-medium text-violet-400 uppercase tracking-wider mb-1">
              Key Takeaway
            </p>
            <p className="text-sm text-zinc-200 leading-relaxed font-medium">
              {content.key_takeaway}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
            {content.body}
          </p>
        </div>

        {/* In Practice */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-amber-400 uppercase tracking-wider mb-2">
            In Practice
          </p>
          <p className="text-sm text-zinc-300 leading-relaxed">
            {content.in_practice}
          </p>
        </div>

        {/* Test Yourself */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider mb-2">
            Test Yourself
          </p>
          {testRevealed ? (
            <p className="text-sm text-zinc-300 leading-relaxed">
              {content.test_yourself}
            </p>
          ) : (
            <button
              onClick={() => setTestRevealed(true)}
              className="text-sm text-zinc-500 italic hover:text-zinc-400 transition-colors"
            >
              Tap to reveal the question...
            </button>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 space-y-2">
        {/* Difficulty toggles */}
        {onRegenerate && (
          <div className="flex gap-2">
            <button
              onClick={() => handleRegenerate('simpler')}
              disabled={!!isRegenerating}
              className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border border-zinc-700 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors disabled:opacity-50"
            >
              {isRegenerating === 'simpler' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Minus className="w-3.5 h-3.5" />
              )}
              Simpler
            </button>
            <button
              onClick={() => handleRegenerate('deeper')}
              disabled={!!isRegenerating}
              className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border border-zinc-700 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors disabled:opacity-50"
            >
              {isRegenerating === 'deeper' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Go deeper
            </button>
          </div>
        )}
        <Button size="full" onClick={onComplete} className="gap-2">
          Got it — Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
