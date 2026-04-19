'use client'

import Link from 'next/link'
import { ChevronRight, Pause, Play } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { LearningTrack } from '@/types'

interface TrackCardProps {
  track: LearningTrack
  showActions?: boolean
}

export function TrackCard({ track, showActions = false }: TrackCardProps) {
  const progress = track.progress_pct ?? 0

  const statusColors: Record<string, string> = {
    active: 'success',
    paused: 'warning',
    completed: 'default',
    archived: 'secondary'
  }

  return (
    <Link href={`/tracks/${track.id}`}>
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 hover:border-zinc-700 transition-colors active:scale-[0.99]">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-zinc-800 flex items-center justify-center text-2xl flex-none">
            {track.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-zinc-100 truncate">{track.title}</h3>
              <ChevronRight className="w-4 h-4 text-zinc-600 flex-none" />
            </div>
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{track.description}</p>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1">
                <Progress value={progress} className="h-1.5" />
              </div>
              <span className="text-xs text-zinc-500 flex-none">{Math.round(progress)}%</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant={statusColors[track.status] as 'success' | 'warning' | 'default' | 'secondary'}>
                {track.status}
              </Badge>
              {track.topic_count !== undefined && (
                <span className="text-xs text-zinc-600">
                  {track.mastered_count ?? 0}/{track.topic_count} topics
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}

interface TrackMiniProps {
  track: LearningTrack
  isActive?: boolean
  onClick?: () => void
}

export function TrackMini({ track, isActive, onClick }: TrackMiniProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all flex-none w-[80px]',
        isActive
          ? 'border-violet-600 bg-violet-950/40'
          : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
      )}
    >
      <div className="relative w-10 h-10 flex items-center justify-center">
        {/* Progress ring */}
        <svg className="absolute inset-0 w-10 h-10 -rotate-90" viewBox="0 0 40 40">
          <circle
            cx="20" cy="20" r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-zinc-800"
          />
          <circle
            cx="20" cy="20" r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${(track.progress_pct ?? 0) * 1.005} 100.5`}
            className={isActive ? 'text-violet-500' : 'text-zinc-600'}
          />
        </svg>
        <span className="text-xl z-10">{track.icon}</span>
      </div>
      <span className="text-[10px] text-zinc-400 text-center leading-tight line-clamp-2">
        {track.title}
      </span>
    </button>
  )
}
