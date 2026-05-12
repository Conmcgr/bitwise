import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, Users } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'

export default async function SharedTrackPage({
  params
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const supabase = await createServiceClient()

  const { data: share } = await supabase
    .from('shared_tracks')
    .select('track_id, view_count')
    .eq('token', token)
    .single()

  if (!share) notFound()

  // Increment view count (fire-and-forget)
  supabase
    .from('shared_tracks')
    .update({ view_count: share.view_count + 1 })
    .eq('token', token)
    .then(() => {})

  const { data: track } = await supabase
    .from('learning_tracks')
    .select('id, title, description, icon, config')
    .eq('id', share.track_id)
    .single()

  if (!track) notFound()

  const { data: topics } = await supabase
    .from('topics')
    .select('id, title, description, order_index')
    .eq('track_id', share.track_id)
    .order('order_index', { ascending: true })

  const topicList = topics ?? []

  return (
    <div className="min-h-screen bg-zinc-950 px-4 py-8">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Brand */}
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-xl bg-violet-600 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
          <span className="text-sm font-semibold text-zinc-400">Bitwise</span>
        </div>

        {/* Track header */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl">{track.icon}</span>
            <div>
              <h1 className="text-xl font-bold text-zinc-100">{track.title}</h1>
              <span className="text-xs text-zinc-500 capitalize">
                {(track.config as { difficulty?: string })?.difficulty ?? 'beginner'} level
              </span>
            </div>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">{track.description}</p>
          <div className="flex items-center gap-1.5 mt-3 text-xs text-zinc-600">
            <Users className="w-3.5 h-3.5" />
            <span>Shared curriculum · {topicList.length} topics</span>
          </div>
        </div>

        {/* Topics */}
        <div>
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">
            Curriculum
          </h2>
          <div className="space-y-2">
            {topicList.map((topic, i) => (
              <div
                key={topic.id}
                className="flex items-start gap-3 bg-zinc-900 border border-zinc-800 rounded-xl p-3.5"
              >
                <div className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-xs text-zinc-400 flex-none mt-0.5">
                  {i + 1}
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-200">{topic.title}</p>
                  <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">{topic.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Import CTA */}
        <div className="bg-violet-950/40 border border-violet-800/50 rounded-2xl p-5 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-100">
            Import this curriculum to your account
          </p>
          <p className="text-xs text-zinc-500">
            Claude will generate flashcards, quizzes, and explainers for each topic automatically.
          </p>
          <Link
            href={`/login?redirect=/shared/${token}&action=import`}
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-violet-600 text-white text-sm font-semibold hover:bg-violet-700 transition-colors w-full"
          >
            Sign in to import
          </Link>
          <Link
            href={`/signup?redirect=/shared/${token}&action=import`}
            className="block text-xs text-violet-400 hover:text-violet-300 transition-colors"
          >
            Don&apos;t have an account? Sign up free
          </Link>
        </div>
      </div>
    </div>
  )
}
