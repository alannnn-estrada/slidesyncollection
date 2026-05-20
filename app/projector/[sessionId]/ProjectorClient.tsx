'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session, Slide } from '@/lib/supabase/types'
import { useSlideSync } from '@/hooks/useSlideSync'
import { useReactions } from '@/hooks/useReactions'
import { fireReaction } from '@/components/shared/ReactionOverlay'
import ReactionOverlay from '@/components/shared/ReactionOverlay'
import { buildIframeContent, injectRevealBridge } from '@/lib/presentation'
import { createClient } from '@/lib/supabase/client'

interface Props {
  session: Session
  slides: Slide[]
}

export default function ProjectorClient({ session, slides }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const currentSlideRef = useRef(session.current_slide)
  const [revealTotal, setRevealTotal] = useState<number | null>(null)
  const [showControls, setShowControls] = useState(true)
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isReveal = slides.length === 1 && (slides[0]?.content?.includes('reveal.js') ?? false)
  const totalCount = (isReveal && revealTotal !== null) ? revealTotal : (isReveal ? session.total_slides : slides.length)

  const { currentSlide } = useSlideSync(session.id, session.current_slide)
  useEffect(() => { currentSlideRef.current = currentSlide }, [currentSlide])

  // ── Reactions ──────────────────────────────────────────────────────────────
  const [reactionsVisible, setReactionsVisible] = useState(true)
  const reactionsEnabledRef = useRef(true)

  const handleRemoteReaction = useCallback((emoji: string) => {
    if (reactionsEnabledRef.current) fireReaction(emoji, session.id)
  }, [session.id])
  useReactions(session.id, handleRemoteReaction)

  useEffect(() => {
    const supabase = createClient()
    const ch = supabase.channel(`reactions-ctrl:${session.id}`)
      .on('broadcast', { event: 'ctrl' }, (msg: { payload: { enabled: boolean } }) => {
        reactionsEnabledRef.current = msg.payload.enabled
        setReactionsVisible(msg.payload.enabled)
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [session.id])

  const slideForDisplay = isReveal ? slides[0] : slides[Math.min(currentSlide, slides.length - 1)]
  // Always inject the bridge for Reveal — fixes existing sessions stored without it
  const iframeSrcDoc = isReveal && slideForDisplay
    ? injectRevealBridge(slideForDisplay.content)
    : slideForDisplay ? buildIframeContent(slideForDisplay.content) : undefined

  // Forward slide changes to Reveal.js iframe
  useEffect(() => {
    if (!isReveal) return
    iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', index: currentSlide }, '*')
  }, [currentSlide, isReveal])

  // Listen for slidesync-ready from iframe (sets accurate total)
  useEffect(() => {
    if (!isReveal) return
    function handleMessage(e: MessageEvent) {
      if (e.source !== iframeRef.current?.contentWindow) return
      if (e.data?.type === 'slidesync-ready') {
        setRevealTotal(e.data.total)
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'slidesync-goto', index: currentSlideRef.current }, '*'
        )
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isReveal])

  // Auto-hide overlay
  function resetControlsTimer() {
    setShowControls(true)
    if (controlsTimer.current) clearTimeout(controlsTimer.current)
    controlsTimer.current = setTimeout(() => setShowControls(false), 3000)
  }

  useEffect(() => {
    controlsTimer.current = setTimeout(() => setShowControls(false), 3000)
    return () => { if (controlsTimer.current) clearTimeout(controlsTimer.current) }
  }, [])

  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => {})
  }, [])

  return (
    <div
      className="fixed inset-0 bg-black cursor-none hover:cursor-default"
      onMouseMove={resetControlsTimer}
      onTouchStart={resetControlsTimer}
    >
      {reactionsVisible && <ReactionOverlay sessionId={session.id} />}
      {iframeSrcDoc ? (
        <>
          <iframe
            ref={iframeRef}
            srcDoc={iframeSrcDoc}
            key={isReveal ? 'reveal' : currentSlide}
            className="absolute inset-0 w-full h-full border-none"
            sandbox="allow-scripts allow-forms allow-popups"
            title={`Slide ${currentSlide + 1}`}
          />
          {/* Pointer blocker — prevents any direct Reveal interaction */}
          <div className="absolute inset-0 z-10" style={{ pointerEvents: 'all' }} />
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-white/30 text-lg">
          Sin slides
        </div>
      )}

      {/* Controls overlay — fades in on mouse move */}
      <div
        className="fixed bottom-0 left-0 right-0 px-6 py-4 flex items-center justify-between z-20 transition-opacity duration-300"
        style={{
          background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 100%)',
          opacity: showControls ? 1 : 0,
          pointerEvents: showControls ? 'auto' : 'none',
        }}
      >
        <div className="flex items-center gap-4">
          <span className="text-white/90 text-sm font-semibold">{session.title}</span>
          <span className="text-white/50 text-xs font-mono">{currentSlide + 1} / {totalCount}</span>
        </div>
        <button
          className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg text-white text-lg w-10 h-10 flex items-center justify-center cursor-pointer"
          onClick={() => {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
            else document.documentElement.requestFullscreen?.().catch(() => {})
          }}
          title="Alternar pantalla completa"
        >
          ⛶
        </button>
      </div>
    </div>
  )
}
