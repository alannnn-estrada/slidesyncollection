import { useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

type ReactionHandler = (emoji: string) => void

const THROTTLE_MS = 300

export function useReactions(sessionId: string, onReaction: ReactionHandler) {
  const channelRef = useRef<RealtimeChannel | null>(null)
  const lastSentRef = useRef(0)

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`reactions:${sessionId}`)
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        onReaction(payload.emoji as string)
      })
      .subscribe()

    channelRef.current = channel
    return () => { supabase.removeChannel(channel) }
  }, [sessionId, onReaction])

  const sendReaction = useCallback((emoji: string) => {
    const now = Date.now()
    if (now - lastSentRef.current < THROTTLE_MS) return
    lastSentRef.current = now
    channelRef.current?.send({
      type: 'broadcast',
      event: 'reaction',
      payload: { emoji },
    })
  }, [])

  return { sendReaction }
}
