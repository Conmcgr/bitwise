'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

const ICONS = ['📚', '💡', '🧠', '🔬', '💰', '🤖', '🏗️', '🌐', '📊', '🎯', '⚡', '🔮']
const DIFFICULTIES = [
  { value: 'beginner', label: 'Beginner', desc: 'Starting from scratch' },
  { value: 'intermediate', label: 'Intermediate', desc: 'Some familiarity' },
  { value: 'advanced', label: 'Advanced', desc: 'Deep expertise' }
]

export default function NewTrackPage() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState('📚')
  const [difficulty, setDifficulty] = useState('beginner')
  const [customInstructions, setCustomInstructions] = useState('')
  const [resourceUrls, setResourceUrls] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return

    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/tracks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          icon,
          difficulty,
          custom_instructions: customInstructions.trim() || undefined,
          resource_urls: resourceUrls.trim()
            ? resourceUrls.split('\n').map(u => u.trim()).filter(Boolean)
            : undefined
        })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'Failed to create track')
      }

      const track = await res.json()
      router.push(`/tracks/${track.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setLoading(false)
    }
  }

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
          <h1 className="text-xl font-bold text-zinc-100">New Learning Track</h1>
        </div>

        {/* AI indicator */}
        <div className="flex items-center gap-2 bg-violet-950/30 border border-violet-800/40 rounded-xl px-3 py-2.5">
          <Sparkles className="w-4 h-4 text-violet-400 flex-none" />
          <p className="text-xs text-violet-300">
            Claude will generate a curriculum and learning content for this track automatically
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          {/* Icon picker */}
          <div>
            <label className="text-sm font-medium text-zinc-400 mb-2 block">Icon</label>
            <div className="flex flex-wrap gap-2">
              {ICONS.map(i => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setIcon(i)}
                  className={`w-11 h-11 rounded-xl text-xl transition-all ${
                    icon === i
                      ? 'bg-violet-600 ring-2 ring-violet-400 ring-offset-2 ring-offset-zinc-950'
                      : 'bg-zinc-800 hover:bg-zinc-700'
                  }`}
                >
                  {i}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-sm font-medium text-zinc-400 mb-2 block">
              What do you want to learn? <span className="text-red-400">*</span>
            </label>
            <Input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g., Venture Capital Fundamentals"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-medium text-zinc-400 mb-2 block">
              Description <span className="text-zinc-600 text-xs">(optional)</span>
            </label>
            <Textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="What specifically do you want to cover? Any particular angle or focus?"
              rows={3}
            />
          </div>

          {/* Difficulty */}
          <div>
            <label className="text-sm font-medium text-zinc-400 mb-2 block">Your starting level</label>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTIES.map(d => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDifficulty(d.value)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    difficulty === d.value
                      ? 'border-violet-500 bg-violet-950/50'
                      : 'border-zinc-700 bg-zinc-900 hover:border-zinc-600'
                  }`}
                >
                  <p className="text-sm font-medium text-zinc-100">{d.label}</p>
                  <p className="text-[10px] text-zinc-500 mt-0.5">{d.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Custom instructions */}
          <div>
            <label className="text-sm font-medium text-zinc-400 mb-2 block">
              Custom instructions <span className="text-zinc-600 text-xs">(optional)</span>
            </label>
            <Textarea
              value={customInstructions}
              onChange={e => setCustomInstructions(e.target.value)}
              placeholder="e.g., Focus on practical applications. I'm preparing for a specific interview."
              rows={2}
            />
          </div>

          {/* Resource URLs */}
          <div>
            <label className="text-sm font-medium text-zinc-400 mb-2 block">
              Resource URLs <span className="text-zinc-600 text-xs">(optional, one per line)</span>
            </label>
            <Textarea
              value={resourceUrls}
              onChange={e => setResourceUrls(e.target.value)}
              placeholder="https://example.com/article&#10;https://example.com/book"
              rows={3}
            />
          </div>

          {error && (
            <p className="text-sm text-red-400 bg-red-950/30 border border-red-800/50 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <Button type="submit" size="full" disabled={loading || !title.trim()}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating curriculum...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Create Track
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  )
}
