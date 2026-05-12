'use client'

import { useEffect, useState, use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, BookOpen, Play, Pause, Loader2, Sparkles, ChevronRight, Share2, Check, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import type { LearningTrack, Topic } from '@/types'

interface TrackDetailData extends LearningTrack {
  topics: Array<Topic & { content_items: { count: number }[] }>
}

export default function TrackDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [track, setTrack] = useState<TrackDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    fetch(`/api/tracks/${id}`)
      .then(r => r.json())
      .then(data => {
        setTrack(data)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [id])

  async function toggleStatus() {
    if (!track) return
    const newStatus = track.status === 'active' ? 'paused' : 'active'
    const res = await fetch(`/api/tracks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    })
    if (res.ok) {
      setTrack(t => t ? { ...t, status: newStatus } : t)
    }
  }

  async function handleShare() {
    if (sharing) return
    setSharing(true)
    try {
      const res = await fetch(`/api/tracks/${id}/share`, { method: 'POST' })
      if (res.ok) {
        const { token } = await res.json()
        const url = `${window.location.origin}/shared/${token}`
        setShareUrl(url)
        if (navigator.share) {
          await navigator.share({ title: track?.title, url })
        } else {
          await navigator.clipboard.writeText(url)
          setShareCopied(true)
          setTimeout(() => setShareCopied(false), 2000)
        }
      }
    } finally {
      setSharing(false)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      setTimeout(() => setConfirmDelete(false), 4000)
      return
    }
    setDeleting(true)
    const res = await fetch(`/api/tracks/${id}`, { method: 'DELETE' })
    if (res.ok) {
      router.push('/tracks')
    } else {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  async function generateMoreContent(topicId: string, topicTitle: string) {
    if (!track || generating) return
    setGenerating(true)
    try {
      await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          track_id: track.id,
          topic_id: topicId,
          topic_title: topicTitle,
          track_title: track.title,
          track_description: track.description,
          skill_level: (track.config as { difficulty?: string })?.difficulty ?? 'beginner',
          completed_topics: [],
          custom_instructions: (track.config as { custom_instructions?: string })?.custom_instructions
        })
      })
      // Refresh track data
      const res = await fetch(`/api/tracks/${id}`)
      const data = await res.json()
      setTrack(data)
    } finally {
      setGenerating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    )
  }

  if (!track) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <p className="text-zinc-400">Track not found</p>
        <Link href="/tracks"><Button variant="secondary">Back to tracks</Button></Link>
      </div>
    )
  }

  const topics = track.topics ?? []

  return (
    <div className="h-full overflow-y-auto scrollbar-hide">
      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{track.icon}</span>
              <h1 className="text-lg font-bold text-zinc-100 truncate">{track.title}</h1>
            </div>
          </div>
        </div>

        {/* Track overview */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
          <p className="text-sm text-zinc-400 leading-relaxed">{track.description}</p>
          <div className="flex items-center gap-2">
            <Badge variant={track.status === 'active' ? 'success' : 'warning'}>
              {track.status}
            </Badge>
            <Badge variant="secondary">
              {(track.config as { difficulty?: string })?.difficulty}
            </Badge>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-zinc-500">Overall progress</span>
              <span className="text-xs text-zinc-500">{Math.round(track.progress_pct ?? 0)}%</span>
            </div>
            <Progress value={track.progress_pct ?? 0} />
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2">
          <Link href={`/learn?track_id=${track.id}`} className="flex-1">
            <Button size="full" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Study This Track
            </Button>
          </Link>
          <Button variant="secondary" size="icon" onClick={toggleStatus} className="flex-none w-12 h-12">
            {track.status === 'active'
              ? <Pause className="w-4 h-4" />
              : <Play className="w-4 h-4" />
            }
          </Button>
          <Button
            variant="secondary"
            size="icon"
            onClick={handleShare}
            disabled={sharing}
            className="flex-none w-12 h-12"
            title={shareUrl ? (shareCopied ? 'Copied!' : 'Share link') : 'Share curriculum'}
          >
            {sharing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : shareCopied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </Button>
        </div>
        {shareCopied && (
          <p className="text-xs text-emerald-400 text-center">Share link copied to clipboard!</p>
        )}

        {/* Topics */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              Curriculum ({topics.length} topics)
            </h2>
            {topics.length === 0 && (
              <span className="text-xs text-zinc-600">Generating...</span>
            )}
          </div>

          {topics.length === 0 ? (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-violet-500 mx-auto mb-2" />
              <p className="text-sm text-zinc-400">Claude is building your curriculum...</p>
              <p className="text-xs text-zinc-600 mt-1">This usually takes 15-30 seconds. Refresh to check.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {topics.map((topic, i) => {
                const contentCount = topic.content_items?.[0]?.count ?? 0
                return (
                  <div
                    key={topic.id}
                    className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center gap-3"
                  >
                    <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-medium text-zinc-400 flex-none">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-200 truncate">{topic.title}</p>
                      <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{topic.description}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {contentCount > 0 ? (
                          <span className="text-[10px] text-zinc-600">{contentCount} items</span>
                        ) : (
                          <button
                            onClick={() => generateMoreContent(topic.id, topic.title)}
                            disabled={generating}
                            className="flex items-center gap-1 text-[10px] text-violet-400 hover:text-violet-300 transition-colors disabled:opacity-50"
                          >
                            {generating ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Sparkles className="w-3 h-3" />
                            )}
                            Generate content
                          </button>
                        )}
                      </div>
                    </div>
                    {contentCount > 0 && (
                      <Link href={`/learn?track_id=${track.id}&topic_id=${topic.id}`}>
                        <ChevronRight className="w-4 h-4 text-zinc-600 hover:text-zinc-400 transition-colors" />
                      </Link>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
        {/* Delete */}
        <button
          onClick={handleDelete}
          disabled={deleting}
          className={`w-full flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-medium transition-colors ${
            confirmDelete
              ? 'border-red-600 bg-red-950/40 text-red-400 hover:bg-red-950/60'
              : 'border-zinc-800 text-zinc-600 hover:border-zinc-700 hover:text-zinc-400'
          } disabled:opacity-50`}
        >
          {deleting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
          {confirmDelete ? 'Tap again to confirm delete' : 'Delete track'}
        </button>
      </div>
    </div>
  )
}
