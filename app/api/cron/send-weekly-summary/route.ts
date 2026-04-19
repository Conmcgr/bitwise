import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { sendPushNotification } from '@/lib/push'
import type webpush from 'web-push'

export const maxDuration = 60

export async function GET(request: Request) {
  const auth = request.headers.get('authorization')
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = await createServiceClient()

  // Get all users with push subscriptions
  const { data: subscriptions } = await supabase
    .from('push_subscriptions')
    .select('user_id, subscription')

  if (!subscriptions?.length) {
    return NextResponse.json({ sent: 0, message: 'No subscribers' })
  }

  let sent = 0
  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)

  for (const sub of subscriptions) {
    try {
      // Get weekly stats for this user
      const { data: activity } = await supabase
        .from('daily_activity')
        .select('items_completed, streak_count')
        .eq('user_id', sub.user_id)
        .gte('date', weekAgo.toISOString().split('T')[0])

      const totalItems = (activity ?? []).reduce((sum, d) => sum + d.items_completed, 0)
      const streak = (activity ?? []).at(-1)?.streak_count ?? 0

      if (totalItems === 0) continue // Don't notify inactive users

      const { data: mastered } = await supabase
        .from('user_progress')
        .select('id', { count: 'exact' })
        .eq('user_id', sub.user_id)
        .eq('status', 'mastered')

      const title = streak > 1
        ? `🔥 ${streak}-day streak! Keep it up`
        : '📚 Your weekly Bitwise summary'

      const body = `This week: ${totalItems} items completed, ${mastered?.length ?? 0} total mastered.${
        streak > 1 ? ` ${streak}-day learning streak!` : ''
      } Keep learning!`

      await sendPushNotification(
        sub.subscription as unknown as webpush.PushSubscription,
        { title, body, url: '/home' }
      )
      sent++
    } catch (err) {
      console.error(`Failed to send push to user ${sub.user_id}:`, err)
      // Remove invalid subscriptions
      if ((err as { statusCode?: number })?.statusCode === 410) {
        await supabase
          .from('push_subscriptions')
          .delete()
          .eq('user_id', sub.user_id)
      }
    }
  }

  return NextResponse.json({ sent })
}
