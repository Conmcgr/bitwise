import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, Users } from 'lucide-react'

interface SharedData {
  track: {
    id: string
    title: string
    description: string
    icon: string
    config: { difficulty?: string }
  }
  topics: Array<{ id: string; title: string; description: string; order_index: number }>
  token: string
}

async function getSharedTrack(token: string): Promise<SharedData | null> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/api/shared/${token}`,
      { cache: 'no-store' }
    )
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

export default async function SharedTrackPage({
  params
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const data = await getSharedTrack(token)
  if (!data) notFound()

  const { track, topics } = data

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
              <span className="text-xs text-zinc-500 capitalize">{track.config?.difficulty ?? 'beginner'} level</span>
            </div>
          </div>
          <p className="text-sm text-zinc-400 leading-relaxed">{track.description}</p>
          <div className="flex items-center gap-1.5 mt-3 text-xs text-zinc-600">
            <Users className="w-3.5 h-3.5" />
            <span>Shared curriculum · {topics.length} topics</span>
          </div>
        </div>

        {/* Topics */}
        <div>
          <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">
            Curriculum
          </h2>
          <div className="space-y-2">
            {topics.map((topic, i) => (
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
