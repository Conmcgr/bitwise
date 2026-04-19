'use client'

import { useState } from 'react'
import { ChevronRight, Lightbulb, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import type { ContentItem } from '@/types'

interface ExerciseContent {
  title: string
  scenario: string
  task: string
  hints: string[]
  sample_answer: string
}

interface ExerciseProps {
  item: ContentItem
  onComplete: () => void
  queuePosition?: string
}

export function Exercise({ item, onComplete, queuePosition }: ExerciseProps) {
  const [response, setResponse] = useState('')
  const [hintsShown, setHintsShown] = useState(0)
  const [answerRevealed, setAnswerRevealed] = useState(false)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const content = item.content as any as ExerciseContent

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          {item.track && (
            <Badge variant="secondary">{item.track.icon} {item.track.title}</Badge>
          )}
          <Badge variant="warning">Exercise</Badge>
        </div>
        {queuePosition && <span className="text-xs text-zinc-500">{queuePosition}</span>}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {/* Title + Scenario */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-amber-400 uppercase tracking-wider mb-2">Scenario</p>
          <h2 className="text-base font-bold text-zinc-100 mb-3">{content.title}</h2>
          <p className="text-sm text-zinc-300 leading-relaxed">{content.scenario}</p>
        </div>

        {/* Task */}
        <div className="bg-violet-950/30 border border-violet-800/40 rounded-2xl p-4">
          <p className="text-xs font-medium text-violet-400 uppercase tracking-wider mb-1.5">Your Task</p>
          <p className="text-sm text-zinc-200 leading-relaxed">{content.task}</p>
        </div>

        {/* Response area */}
        <div>
          <p className="text-xs text-zinc-500 mb-2">Think it through — jot notes or just reflect:</p>
          <Textarea
            value={response}
            onChange={e => setResponse(e.target.value)}
            placeholder="Write your response..."
            rows={4}
            className="text-sm"
          />
        </div>

        {/* Hints */}
        {content.hints?.length > 0 && hintsShown < content.hints.length && (
          <button
            onClick={() => setHintsShown(n => Math.min(n + 1, content.hints.length))}
            className="flex items-center gap-2 text-sm text-amber-400 hover:text-amber-300 transition-colors"
          >
            <Lightbulb className="w-4 h-4" />
            Show hint ({hintsShown}/{content.hints.length})
          </button>
        )}
        {hintsShown > 0 && (
          <div className="space-y-2">
            {content.hints.slice(0, hintsShown).map((hint, i) => (
              <div key={i} className="bg-amber-950/30 border border-amber-800/40 rounded-xl px-3 py-2">
                <p className="text-xs text-amber-300 leading-relaxed">💡 {hint}</p>
              </div>
            ))}
          </div>
        )}

        {/* Sample answer */}
        {!answerRevealed ? (
          <button
            onClick={() => setAnswerRevealed(true)}
            className="flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <Eye className="w-4 h-4" />
            Reveal sample answer
          </button>
        ) : (
          <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-2xl p-4">
            <p className="text-xs font-medium text-emerald-400 uppercase tracking-wider mb-2">
              Sample Answer
            </p>
            <p className="text-sm text-zinc-300 leading-relaxed">{content.sample_answer}</p>
          </div>
        )}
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
