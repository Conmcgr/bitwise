'use client'

import { useState, useRef, useEffect } from 'react'
import { Volume2, VolumeX, Pause, Play } from 'lucide-react'
import { cn } from '@/lib/utils'

interface TTSButtonProps {
  text: string
  className?: string
}

export function TTSButton({ text, className }: TTSButtonProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isSupported, setIsSupported] = useState(false)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    setIsSupported(typeof window !== 'undefined' && 'speechSynthesis' in window)
    return () => {
      if (typeof window !== 'undefined') window.speechSynthesis?.cancel()
    }
  }, [])

  function play() {
    if (!isSupported) return
    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1.0
    utterance.pitch = 1.0
    utterance.onstart = () => { setIsPlaying(true); setIsPaused(false) }
    utterance.onend = () => { setIsPlaying(false); setIsPaused(false) }
    utterance.onerror = () => { setIsPlaying(false); setIsPaused(false) }
    utteranceRef.current = utterance
    window.speechSynthesis.speak(utterance)
  }

  function pause() {
    window.speechSynthesis.pause()
    setIsPaused(true)
  }

  function resume() {
    window.speechSynthesis.resume()
    setIsPaused(false)
  }

  function stop() {
    window.speechSynthesis.cancel()
    setIsPlaying(false)
    setIsPaused(false)
  }

  if (!isSupported) return null

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {!isPlaying ? (
        <button
          onClick={play}
          className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-zinc-700 text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors text-xs"
          title="Read aloud"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>Read aloud</span>
        </button>
      ) : (
        <div className="flex items-center gap-1">
          <button
            onClick={isPaused ? resume : pause}
            className="w-8 h-8 rounded-lg border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={stop}
            className="w-8 h-8 rounded-lg border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:border-zinc-600 transition-colors"
          >
            <VolumeX className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}
