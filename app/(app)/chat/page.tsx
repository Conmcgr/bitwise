'use client'

import { useState, useEffect } from 'react'
import { ChevronDown, Clock, Trash2, Plus } from 'lucide-react'
import { ChatInterface } from '@/components/chat/chat-interface'
import { formatRelativeTime } from '@/lib/utils'
import type { LearningTrack, ChatMessage } from '@/types'

interface ChatSession {
  id: string
  track_id: string | null
  track: { title: string; icon: string } | null
  created_at: string
  updated_at: string
  message_count: number
  preview: string
  messages: ChatMessage[]
}

export default function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [tracks, setTracks] = useState<LearningTrack[]>([])
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [selectedTrack, setSelectedTrack] = useState<LearningTrack | null>(null)
  const [initialMessages, setInitialMessages] = useState<ChatMessage[]>([])
  const [showTrackPicker, setShowTrackPicker] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/tracks').then(r => r.json()),
      fetch('/api/chat/sessions').then(r => r.json())
    ]).then(([tracksData, sessionsData]) => {
      if (Array.isArray(tracksData)) setTracks(tracksData)
      if (Array.isArray(sessionsData)) setSessions(sessionsData)
    }).catch(console.error)
  }, [])

  function startNewSession() {
    setSessionId(null)
    setInitialMessages([])
    setShowHistory(false)
  }

  function resumeSession(session: ChatSession) {
    setSessionId(session.id)
    setInitialMessages(session.messages)
    const track = tracks.find(t => t.id === session.track_id) ?? null
    setSelectedTrack(track)
    setShowHistory(false)
  }

  async function deleteSession(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    await fetch(`/api/chat/sessions?id=${id}`, { method: 'DELETE' })
    setSessions(s => s.filter(s => s.id !== id))
    if (sessionId === id) startNewSession()
  }

  function handleTrackSelect(track: LearningTrack | null) {
    setSelectedTrack(track)
    setSessionId(null)
    setInitialMessages([])
    setShowTrackPicker(false)
  }

  function handleSessionCreated(id: string) {
    setSessionId(id)
    // Refresh session list in background
    fetch('/api/chat/sessions')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setSessions(data) })
      .catch(console.error)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex-none border-b border-zinc-800 px-4 py-2.5 flex items-center gap-2">
        {/* Track context selector */}
        <button
          onClick={() => { setShowTrackPicker(v => !v); setShowHistory(false) }}
          className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-200 transition-colors flex-1 min-w-0"
        >
          <span className="truncate">
            {selectedTrack ? `${selectedTrack.icon} ${selectedTrack.title}` : 'All tracks'}
          </span>
          <ChevronDown className={`w-3.5 h-3.5 flex-none transition-transform ${showTrackPicker ? 'rotate-180' : ''}`} />
        </button>

        <div className="flex items-center gap-1">
          {/* History button */}
          <button
            onClick={() => { setShowHistory(v => !v); setShowTrackPicker(false) }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${showHistory ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300'}`}
          >
            <Clock className="w-4 h-4" />
          </button>
          {/* New chat button */}
          <button
            onClick={startNewSession}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Dropdowns */}
      {showTrackPicker && (
        <div className="flex-none border-b border-zinc-800 bg-zinc-950">
          <button
            onClick={() => handleTrackSelect(null)}
            className="w-full text-left px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors border-b border-zinc-800/50"
          >
            All tracks
          </button>
          {tracks.map(track => (
            <button
              key={track.id}
              onClick={() => handleTrackSelect(track)}
              className="w-full text-left px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800 transition-colors border-b border-zinc-800/50 last:border-0"
            >
              {track.icon} {track.title}
            </button>
          ))}
        </div>
      )}

      {showHistory && sessions.length > 0 && (
        <div className="flex-none border-b border-zinc-800 bg-zinc-950 max-h-64 overflow-y-auto">
          {sessions.map(session => (
            <button
              key={session.id}
              onClick={() => resumeSession(session)}
              className={`w-full text-left px-4 py-3 hover:bg-zinc-800 transition-colors border-b border-zinc-800/50 last:border-0 flex items-start gap-3 ${sessionId === session.id ? 'bg-zinc-800/50' : ''}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {session.track && (
                    <span className="text-xs text-zinc-500">{session.track.icon} {session.track.title}</span>
                  )}
                  <span className="text-[10px] text-zinc-600">{formatRelativeTime(session.updated_at)}</span>
                </div>
                <p className="text-sm text-zinc-300 truncate mt-0.5">{session.preview}</p>
                <p className="text-[10px] text-zinc-600 mt-0.5">{session.message_count} messages</p>
              </div>
              <button
                onClick={(e) => deleteSession(session.id, e)}
                className="flex-none text-zinc-700 hover:text-red-400 transition-colors mt-0.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </button>
          ))}
        </div>
      )}

      {showHistory && sessions.length === 0 && (
        <div className="flex-none border-b border-zinc-800 px-4 py-3 text-sm text-zinc-500 text-center">
          No previous conversations
        </div>
      )}

      {/* Chat */}
      <div className="flex-1 overflow-hidden px-4 py-3">
        <ChatInterface
          key={sessionId ?? 'new'}
          sessionId={sessionId}
          track={selectedTrack}
          initialMessages={initialMessages}
          onSessionCreated={handleSessionCreated}
        />
      </div>
    </div>
  )
}
