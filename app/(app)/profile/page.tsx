'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Flame, BookOpen, Trophy, Clock, Loader2, LogOut, Bell, BellOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { MasteryMap } from '@/components/profile/mastery-map'
import type { UserStats } from '@/types'

interface TrackMastery {
  id: string
  title: string
  icon: string
  topics: Array<{
    id: string
    title: string
    total: number
    mastered: number
    attempted: number
    mastery_pct: number
  }>
}

export default function ProfilePage() {
  const [stats, setStats] = useState<UserStats | null>(null)
  const [masteryTracks, setMasteryTracks] = useState<TrackMastery[]>([])
  const [loading, setLoading] = useState(true)
  const [userEmail, setUserEmail] = useState('')
  const [pushSupported, setPushSupported] = useState(false)
  const [pushEnabled, setPushEnabled] = useState(false)
  const [pushLoading, setPushLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const [statsRes, masteryRes, { data: { user } }] = await Promise.all([
        fetch('/api/stats').then(r => r.json()),
        fetch('/api/stats/mastery').then(r => r.json()),
        supabase.auth.getUser()
      ])
      setStats(statsRes)
      setMasteryTracks(Array.isArray(masteryRes) ? masteryRes : [])
      setUserEmail(user?.email ?? '')
      setLoading(false)
    }
    load()

    // Check push support
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      setPushSupported(true)
      navigator.serviceWorker.ready.then(async reg => {
        const sub = await reg.pushManager.getSubscription()
        setPushEnabled(!!sub)
      })
    }
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  async function togglePush() {
    if (pushLoading) return
    setPushLoading(true)
    try {
      const reg = await navigator.serviceWorker.ready
      if (pushEnabled) {
        const sub = await reg.pushManager.getSubscription()
        if (sub) {
          await sub.unsubscribe()
          await fetch('/api/push/subscribe', { method: 'DELETE' })
        }
        setPushEnabled(false)
      } else {
        const keyRes = await fetch('/api/push/subscribe')
        const { publicKey } = await keyRes.json()
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey
        })
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: sub })
        })
        setPushEnabled(true)
      }
    } catch (err) {
      console.error('Push toggle failed:', err)
    } finally {
      setPushLoading(false)
    }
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

        {/* Mastery Map */}
        {masteryTracks.length > 0 && (
          <MasteryMap tracks={masteryTracks} />
        )}

        {/* Push notifications */}
        {pushSupported && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-zinc-200">Weekly summaries</p>
              <p className="text-xs text-zinc-500 mt-0.5">Get a push notification with your weekly stats</p>
            </div>
            <button
              onClick={togglePush}
              disabled={pushLoading}
              className={`flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-medium transition-colors ${
                pushEnabled
                  ? 'bg-violet-600 text-white hover:bg-violet-700'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
              } disabled:opacity-50`}
            >
              {pushLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : pushEnabled ? (
                <Bell className="w-3.5 h-3.5" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              {pushEnabled ? 'On' : 'Off'}
            </button>
          </div>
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
