import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface SlideSyncOptions {
  onStatusChange?: (status: string) => void
}

export function useSlideSync(sessionId: string, initialSlide = 0, options?: SlideSyncOptions) {
  const [currentSlide, setCurrentSlide] = useState(initialSlide)
  const onStatusChangeRef = useRef(options?.onStatusChange)
  useEffect(() => { onStatusChangeRef.current = options?.onStatusChange }, [options?.onStatusChange])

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
          onStatusChangeRef.current?.(next.status)
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [sessionId])

  return { currentSlide, setCurrentSlide }
}
