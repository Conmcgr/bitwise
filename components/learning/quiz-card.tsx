'use client'

import { useState } from 'react'
import { CheckCircle2, XCircle, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ContentItem, QuizContent } from '@/types'

interface QuizCardProps {
  item: ContentItem
  onComplete: (correct: boolean) => void
  queuePosition?: string
}

export function QuizCard({ item, onComplete, queuePosition }: QuizCardProps) {
  const [selected, setSelected] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)

  const content = item.content as QuizContent
  const correctIndex = content.options.findIndex(o => o.is_correct)

  function handleSelect(idx: number) {
    if (revealed) return
    setSelected(idx)
  }

  function handleReveal() {
    if (selected === null) return
    setRevealed(true)
  }

  function handleNext() {
    onComplete(selected === correctIndex)
  }

  function optionState(idx: number) {
    if (!revealed) {
      return selected === idx ? 'selected' : 'default'
    }
    if (idx === correctIndex) return 'correct'
    if (idx === selected && selected !== correctIndex) return 'wrong'
    return 'dim'
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          {item.track && (
            <Badge variant="secondary">{item.track.icon} {item.track.title}</Badge>
          )}
          <Badge variant="default">Quiz</Badge>
        </div>
        {queuePosition && (
          <span className="text-xs text-zinc-500">{queuePosition}</span>
        )}
      </div>

      {/* Question */}
      <div className="flex-1 flex flex-col gap-4">
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <p className="text-xs text-zinc-500 uppercase tracking-widest mb-3">Question</p>
          <p className="text-base font-medium text-zinc-100 leading-relaxed">
            {content.question}
          </p>
        </div>

        {/* Options */}
        <div className="flex flex-col gap-2">
          {content.options.map((option, idx) => {
            const state = optionState(idx)
            return (
              <button
                key={idx}
                onClick={() => handleSelect(idx)}
                disabled={revealed}
                className={cn(
                  'w-full text-left p-4 rounded-xl border transition-all duration-200 text-sm leading-relaxed',
                  state === 'default' && 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:bg-zinc-800',
                  state === 'selected' && 'border-violet-500 bg-violet-950/50 text-zinc-100',
                  state === 'correct' && 'border-emerald-500 bg-emerald-950/50 text-emerald-100',
                  state === 'wrong' && 'border-red-500 bg-red-950/50 text-red-100',
                  state === 'dim' && 'border-zinc-800 bg-zinc-900/50 text-zinc-600 opacity-60'
                )}
              >
                <div className="flex items-start gap-3">
                  <span className="flex-none w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-bold mt-0.5">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1">{option.text}</span>
                  {revealed && idx === correctIndex && (
                    <CheckCircle2 className="flex-none w-5 h-5 text-emerald-400 mt-0.5" />
                  )}
                  {revealed && idx === selected && selected !== correctIndex && (
                    <XCircle className="flex-none w-5 h-5 text-red-400 mt-0.5" />
                  )}
                </div>
              </button>
            )
          })}
        </div>

        {/* Explanation */}
        {revealed && (
          <div className={cn(
            'rounded-xl p-4 border text-sm',
            selected === correctIndex
              ? 'border-emerald-800 bg-emerald-950/30'
              : 'border-red-800 bg-red-950/30'
          )}>
            <p className="font-medium text-zinc-100 mb-1">
              {selected === correctIndex ? '✓ Correct!' : '✗ Not quite'}
            </p>
            <p className="text-zinc-400 leading-relaxed">
              {content.options[correctIndex]?.explanation || content.explanation}
            </p>
          </div>
        )}
      </div>

      {/* Action button */}
      <div className="mt-4">
        {!revealed ? (
          <Button
            size="full"
            onClick={handleReveal}
            disabled={selected === null}
          >
            Check Answer
          </Button>
        ) : (
          <Button
            size="full"
            onClick={handleNext}
            className="gap-2"
          >
            Next <ChevronRight className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
