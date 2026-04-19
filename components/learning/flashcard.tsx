'use client'

import { useState, useRef } from 'react'
import { motion, useMotionValue, useTransform, animate } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { ContentItem } from '@/types'
import type { FlashcardContent } from '@/types'
import type { UIRating } from '@/lib/sm2'

interface FlashcardProps {
  item: ContentItem
  onRate: (rating: UIRating) => void
  queuePosition?: string
}

export function Flashcard({ item, onRate, queuePosition }: FlashcardProps) {
  const [isFlipped, setIsFlipped] = useState(false)
  const [isRating, setIsRating] = useState(false)
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-200, 200], [-15, 15])
  const opacity = useTransform(x, [-200, -100, 0, 100, 200], [0, 1, 1, 1, 0])
  const cardRef = useRef<HTMLDivElement>(null)

  const content = item.content as FlashcardContent

  async function handleRate(rating: UIRating) {
    if (isRating) return
    setIsRating(true)
    const direction = rating === 'dont_know' ? -300 : 300
    await animate(x, direction, { duration: 0.3 })
    onRate(rating)
    x.set(0)
    setIsFlipped(false)
    setIsRating(false)
  }

  const difficultyLabel = ['', 'Intro', 'Basic', 'Core', 'Advanced', 'Expert'][item.difficulty] ?? 'Core'

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          {item.track && (
            <Badge variant="secondary">{item.track.icon} {item.track.title}</Badge>
          )}
          <Badge variant="secondary">{difficultyLabel}</Badge>
        </div>
        {queuePosition && (
          <span className="text-xs text-zinc-500">{queuePosition}</span>
        )}
      </div>

      {/* Card */}
      <motion.div
        ref={cardRef}
        style={{ x, rotate, opacity }}
        drag={isFlipped ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.7}
        onDragEnd={(_, info) => {
          if (Math.abs(info.offset.x) > 100) {
            handleRate(info.offset.x < 0 ? 'dont_know' : 'got_it')
          }
        }}
        className="relative flex-1 cursor-pointer select-none"
        onClick={() => !isFlipped && setIsFlipped(true)}
      >
        {/* Swipe indicators */}
        {isFlipped && (
          <>
            <motion.div
              className="absolute inset-0 rounded-2xl bg-red-500/10 flex items-center justify-start pl-6 z-10 pointer-events-none"
              style={{ opacity: useTransform(x, [-100, 0], [1, 0]) }}
            >
              <span className="text-red-400 font-bold text-lg">✗ Don&apos;t know</span>
            </motion.div>
            <motion.div
              className="absolute inset-0 rounded-2xl bg-emerald-500/10 flex items-center justify-end pr-6 z-10 pointer-events-none"
              style={{ opacity: useTransform(x, [0, 100], [0, 1]) }}
            >
              <span className="text-emerald-400 font-bold text-lg">Got it ✓</span>
            </motion.div>
          </>
        )}

        <div className="h-full bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-lg">
          {!isFlipped ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center gap-4">
              <span className="text-xs font-medium text-zinc-500 uppercase tracking-widest">Question</span>
              <p className="text-xl font-medium text-zinc-100 leading-relaxed">{content.front}</p>
              {content.hint && (
                <p className="text-sm text-zinc-500 italic">{content.hint}</p>
              )}
              <div className="mt-6 flex items-center gap-2 text-zinc-500">
                <RotateCcw className="w-4 h-4" />
                <span className="text-sm">Tap to reveal</span>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col p-6 gap-4">
              <div className="flex-none">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-widest">Answer</span>
              </div>
              <div className="flex-1 flex items-center justify-center">
                <p className="text-lg font-medium text-zinc-100 leading-relaxed text-center">{content.back}</p>
              </div>
              <div className="flex-none border-t border-zinc-800 pt-4">
                <p className="text-xs text-zinc-500 text-center mb-1">Question</p>
                <p className="text-sm text-zinc-400 text-center">{content.front}</p>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Action buttons */}
      <div className="mt-4">
        {!isFlipped ? (
          <Button
            variant="secondary"
            size="full"
            onClick={() => setIsFlipped(true)}
          >
            Reveal Answer
          </Button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            <Button
              variant="destructive"
              size="sm"
              className="flex-col h-16 gap-0.5"
              onClick={() => handleRate('dont_know')}
              disabled={isRating}
            >
              <span className="text-lg">✗</span>
              <span className="text-[10px]">Blank</span>
            </Button>
            <Button
              variant="warning"
              size="sm"
              className="flex-col h-16 gap-0.5"
              onClick={() => handleRate('hard')}
              disabled={isRating}
            >
              <span className="text-lg">😓</span>
              <span className="text-[10px]">Hard</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="flex-col h-16 gap-0.5"
              onClick={() => handleRate('got_it')}
              disabled={isRating}
            >
              <span className="text-lg">✓</span>
              <span className="text-[10px]">Got it</span>
            </Button>
            <Button
              variant="success"
              size="sm"
              className="flex-col h-16 gap-0.5"
              onClick={() => handleRate('easy')}
              disabled={isRating}
            >
              <span className="text-lg">⚡</span>
              <span className="text-[10px]">Easy</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
