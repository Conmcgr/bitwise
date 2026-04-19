'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Flame, BookOpen, Trophy, Clock, Loader2, LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import type { UserStats } from '@/types'

export default function ProfilePage() {
  const [stats, setStats] = useState<UserStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [userEmail, setUserEmail] = useState('')
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const [statsRes, { data: { user } }] = await Promise.all([
        fetch('/api/stats').then(r => r.json()),
        supabase.auth.getUser()
      ])
      setStats(statsRes)
      setUserEmail(user?.email ?? '')
      setLoading(false)
    }
    load()
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto scrollbar-hide">
      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        <h1 className="text-xl font-bold text-zinc-100">Profile</h1>

        {/* User info */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-violet-600 flex items-center justify-center text-xl font-bold text-white">
              {userEmail[0]?.toUpperCase() ?? '?'}
            </div>
            <div>
              <p className="font-semibold text-zinc-100">{userEmail}</p>
              <p className="text-xs text-zinc-500">Learning since today</p>
            </div>
          </div>
        </div>

        {/* Stats grid */}
        {stats && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <Flame className="w-5 h-5 text-amber-400 mb-2" />
                <p className="text-2xl font-bold text-zinc-100">{stats.streak_count}</p>
                <p className="text-xs text-zinc-500">Day streak</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <Trophy className="w-5 h-5 text-violet-400 mb-2" />
                <p className="text-2xl font-bold text-zinc-100">{stats.total_mastered}</p>
                <p className="text-xs text-zinc-500">Items mastered</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <BookOpen className="w-5 h-5 text-blue-400 mb-2" />
                <p className="text-2xl font-bold text-zinc-100">{stats.weekly_items}</p>
                <p className="text-xs text-zinc-500">This week</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <Clock className="w-5 h-5 text-emerald-400 mb-2" />
                <p className="text-2xl font-bold text-zinc-100">{stats.weekly_minutes}</p>
                <p className="text-xs text-zinc-500">Minutes this week</p>
              </div>
            </div>

            {/* Review forecast */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
              <p className="text-sm font-semibold text-zinc-300 mb-3">Review Forecast</p>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-zinc-400">Due now</span>
                  <span className={stats.review_due_count > 0 ? 'text-violet-400 font-semibold' : 'text-zinc-500'}>
                    {stats.review_due_count} items
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-zinc-400">Due tomorrow</span>
                  <span className="text-zinc-500">{stats.review_due_tomorrow} items</span>
                </div>
              </div>
            </div>

            {/* Track mastery */}
            {stats.tracks.length > 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <p className="text-sm font-semibold text-zinc-300 mb-4">Track Progress</p>
                <div className="space-y-4">
                  {stats.tracks.map(track => (
                    <div key={track.id}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm text-zinc-300">{track.icon} {track.title}</span>
                        <span className="text-xs text-zinc-500">{track.mastered}/{track.total}</span>
                      </div>
                      <Progress value={track.progress_pct} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Sign out */}
        <Button variant="ghost" size="full" onClick={handleSignOut} className="text-zinc-500">
          <LogOut className="w-4 h-4" />
          Sign out
        </Button>
      </div>
    </div>
  )
}
