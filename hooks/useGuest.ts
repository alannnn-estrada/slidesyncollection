'use client'

import { useState, useEffect } from 'react'
import { getFingerprint } from '@/lib/fingerprint'
import type { Guest } from '@/lib/supabase/types'

export function useGuest(sessionId: string) {
  const [guest, setGuest] = useState<Guest | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let heartbeatId: ReturnType<typeof setInterval> | null = null

    async function identify() {
      try {
        const storageKey = `guest_${sessionId}`
        const stored = localStorage.getItem(storageKey)

        const fingerprint = await getFingerprint()

        const res = await fetch('/api/guests/identify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_id: sessionId,
            fingerprint,
            ...(stored ? { existing_guest_id: JSON.parse(stored).guestId } : {}),
          }),
        })

        if (res.ok) {
          const { guest } = await res.json()
          setGuest(guest)
          localStorage.setItem(storageKey, JSON.stringify({ guestId: guest.id }))

          // Keep last_seen fresh — host uses this to distinguish active guests
          heartbeatId = setInterval(() => {
            void fetch(`/api/guests/${guest.id}`, { method: 'PATCH' })
          }, 60_000)
        }
      } finally {
        setLoading(false)
      }
    }

    void identify()

    return () => { if (heartbeatId) clearInterval(heartbeatId) }
  }, [sessionId])

  return { guest, loading }
}
