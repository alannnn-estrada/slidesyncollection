import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Poll } from '@/lib/supabase/types'

export function usePoll(sessionId: string) {
  const [activePoll, setActivePoll] = useState<Poll | null>(null)
  const [results, setResults] = useState<{ counts: Record<string, number>; total: number } | null>(null)

  useEffect(() => {
    const supabase = createClient()

    // Fetch current active poll on mount
    supabase
      .from('polls')
      .select('*')
      .eq('session_id', sessionId)
      .eq('is_active', true)
      .maybeSingle()
      .then(({ data }) => setActivePoll(data ?? null))

    // Subscribe to poll activation changes
    const channel = supabase
      .channel(`polls:${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'polls', filter: `session_id=eq.${sessionId}` },
        (payload) => {
          const poll = payload.new as Poll
          if (poll.is_active) {
            setActivePoll(poll)
            setResults(null)
          } else if (activePoll?.id === poll.id) {
            setActivePoll(null)
          }
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [sessionId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Subscribe to vote updates when a poll is active
  useEffect(() => {
    if (!activePoll) return
    const supabase = createClient()

    const fetchResults = async () => {
      try {
        const res = await fetch(`/api/polls/${activePoll.id}/vote`)
        if (res.ok) setResults(await res.json())
      } catch {
        // Network error — results will update on next vote event
      }
    }
    fetchResults()

    const channel = supabase
      .channel(`votes:${activePoll.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'poll_votes', filter: `poll_id=eq.${activePoll.id}` },
        () => fetchResults()
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [activePoll?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  return { activePoll, results }
}
