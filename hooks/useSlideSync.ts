import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function useSlideSync(sessionId: string, initialSlide = 0) {
  const [currentSlide, setCurrentSlide] = useState(initialSlide)

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`session-sync:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'sessions',
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          const next = payload.new as { current_slide: number; status: string }
          setCurrentSlide(next.current_slide)
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [sessionId])

  return { currentSlide, setCurrentSlide }
}
