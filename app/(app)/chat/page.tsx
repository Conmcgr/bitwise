'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ChatInterface } from '@/components/chat/chat-interface'
import type { LearningTrack } from '@/types'
import { useEffect } from 'react'

export default function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [tracks, setTracks] = useState<LearningTrack[]>([])
  const [selectedTrack, setSelectedTrack] = useState<LearningTrack | null>(null)
  const [showTrackPicker, setShowTrackPicker] = useState(false)

  useEffect(() => {
    fetch('/api/tracks')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setTracks(data)
      })
      .catch(console.error)
  }, [])

  function handleTrackSelect(track: LearningTrack | null) {
    setSelectedTrack(track)
    setSessionId(null) // start new session when switching track
    setShowTrackPicker(false)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Track context selector */}
      <div className="flex-none border-b border-zinc-800 px-4 py-3">
        <button
          onClick={() => setShowTrackPicker(v => !v)}
          className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <span>
            {selectedTrack
              ? `${selectedTrack.icon} ${selectedTrack.title}`
              : 'All tracks'}
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${showTrackPicker ? 'rotate-180' : ''}`} />
        </button>

        {showTrackPicker && (
          <div className="mt-2 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <button
              onClick={() => handleTrackSelect(null)}
              className="w-full text-left px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors border-b border-zinc-800"
            >
              All tracks
            </button>
            {tracks.map(track => (
              <button
                key={track.id}
                onClick={() => handleTrackSelect(track)}
                className="w-full text-left px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors border-b border-zinc-800 last:border-0"
              >
                {track.icon} {track.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chat */}
      <div className="flex-1 overflow-hidden px-4 py-3">
        <ChatInterface
          sessionId={sessionId}
          track={selectedTrack}
          onSessionCreated={setSessionId}
        />
      </div>
    </div>
  )
}
