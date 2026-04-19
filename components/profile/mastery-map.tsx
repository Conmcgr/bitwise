'use client'

import { cn } from '@/lib/utils'

interface TopicMastery {
  id: string
  title: string
  total: number
  mastered: number
  attempted: number
  mastery_pct: number
}

interface TrackMastery {
  id: string
  title: string
  icon: string
  topics: TopicMastery[]
}

interface MasteryMapProps {
  tracks: TrackMastery[]
}

function MasteryCell({ topic }: { topic: TopicMastery }) {
  const pct = topic.mastery_pct

  let bg: string
  let label: string
  if (topic.total === 0) {
    bg = 'bg-zinc-800 border-zinc-700'
    label = 'No content yet'
  } else if (pct >= 80) {
    bg = 'bg-emerald-600 border-emerald-500'
    label = `${Math.round(pct)}% mastered`
  } else if (pct >= 40) {
    bg = 'bg-amber-600 border-amber-500'
    label = `${Math.round(pct)}% mastered`
  } else if (topic.attempted > 0 || topic.mastered > 0) {
    bg = 'bg-red-700 border-red-600'
    label = `${Math.round(pct)}% mastered`
  } else {
    bg = 'bg-zinc-700 border-zinc-600'
    label = 'Not started'
  }

  return (
    <div
      className={cn(
        'group relative w-8 h-8 rounded-md border cursor-default transition-transform hover:scale-110',
        bg
      )}
      title={`${topic.title}: ${label}`}
    >
      {/* Tooltip */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-zinc-800 border border-zinc-700 rounded-lg text-[10px] text-zinc-200 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 shadow-lg">
        <p className="font-medium">{topic.title}</p>
        <p className="text-zinc-400">{label}</p>
      </div>
    </div>
  )
}

export function MasteryMap({ tracks }: MasteryMapProps) {
  if (!tracks.length) return null

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-semibold text-zinc-300">Mastery Map</p>
        <div className="flex items-center gap-3 text-[10px] text-zinc-500">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-zinc-700 inline-block" /> Not started
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-700 inline-block" /> Learning
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-600 inline-block" /> Progressing
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" /> Mastered
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {tracks.map(track => (
          <div key={track.id}>
            <p className="text-xs text-zinc-500 mb-2">
              {track.icon} {track.title}
            </p>
            {track.topics.length === 0 ? (
              <p className="text-xs text-zinc-700 italic">No topics yet</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {track.topics.map(topic => (
                  <MasteryCell key={topic.id} topic={topic} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
