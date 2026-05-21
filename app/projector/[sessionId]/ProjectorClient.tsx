'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session, Slide } from '@/lib/supabase/types'
import { useSlideSync } from '@/hooks/useSlideSync'
import { useReactions } from '@/hooks/useReactions'
import { fireReaction } from '@/components/shared/ReactionOverlay'
import ReactionOverlay from '@/components/shared/ReactionOverlay'
import ConfettiOverlay from '@/components/shared/ConfettiOverlay'
import { buildIframeContent, injectRevealBridge, decodeSlide } from '@/lib/presentation'
import { createClient } from '@/lib/supabase/client'
import QRDisplay from '@/components/host/QRDisplay'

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
  const [liveStatus, setLiveStatus] = useState(session.status)

  const isReveal = slides.length === 1 && (slides[0]?.content?.includes('reveal.js') ?? false)
  const totalCount = (isReveal && revealTotal !== null) ? revealTotal : (isReveal ? session.total_slides : slides.length)

  const { currentSlide } = useSlideSync(session.id, session.current_slide)
  useEffect(() => { currentSlideRef.current = currentSlide }, [currentSlide])

  // ── Reactions ──────────────────────────────────────────────────────────────
  const [reactionsVisible, setReactionsVisible] = useState(true)
  const reactionsEnabledRef = useRef(true)
  const [confettiActive, setConfettiActive] = useState(false)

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
      .on('broadcast', { event: 'confetti' }, () => {
        setConfettiActive(true)
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [session.id])

  // Session status subscription — shows waiting screen before host starts
  useEffect(() => {
    const supabase = createClient()
    const ch = supabase.channel(`proj-session:${session.id}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'sessions', filter: `id=eq.${session.id}`,
      }, (payload: { new: { status: string } }) => {
        setLiveStatus(payload.new.status as Session['status'])
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [session.id])

  // Auto-confetti when session ends
  useEffect(() => {
    if (liveStatus === 'ended') setConfettiActive(true)
  }, [liveStatus])

  const slideForDisplay = isReveal ? slides[0] : slides[Math.min(currentSlide, slides.length - 1)]
  // Always inject the bridge for Reveal — fixes existing sessions stored without it
  const iframeSrcDoc = isReveal && slideForDisplay
    ? injectRevealBridge(slideForDisplay.content)
    : slideForDisplay ? buildIframeContent(slideForDisplay.content) : undefined

  // Forward slide changes to Reveal.js iframe using decoded {h,v}
  useEffect(() => {
    if (!isReveal) return
    const { h, v } = decodeSlide(currentSlide)
    iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', h, v }, '*')
  }, [currentSlide, isReveal])

  // Listen for slidesync-ready
  useEffect(() => {
    if (!isReveal) return
    function handleMessage(e: MessageEvent) {
      if (e.source !== iframeRef.current?.contentWindow) return
      if (e.data?.type === 'slidesync-ready') {
        setRevealTotal(e.data.total)
        const { h, v } = decodeSlide(currentSlideRef.current)
          ; (e.source as Window).postMessage({ type: 'slidesync-goto', h, v }, '*')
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
    document.documentElement.requestFullscreen?.().catch(() => { })
  }, [])

  // Waiting screen — shown before host starts (great for projectors while students join)
  if (liveStatus === 'waiting') {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-8 bg-[#07070f]"
        style={{ background: 'radial-gradient(ellipse at center, #0d0d2a 0%, #07070f 70%)' }}>
        <div className="flex flex-col items-center gap-2">
          <p className="text-white/30 text-sm uppercase tracking-widest font-semibold">Únete a la sesión</p>
          <h1 className="text-3xl font-bold text-white/90 text-center px-8">{session.title}</h1>
        </div>
        <QRDisplay code={session.code} size="lg" hideModal />
        <p className="text-white/25 text-sm animate-pulse">Esperando que la presentación inicie…</p>
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 bg-black cursor-none hover:cursor-default"
      onMouseMove={resetControlsTimer}
      onTouchStart={resetControlsTimer}
    >
      {reactionsVisible && <ReactionOverlay sessionId={session.id} />}
      <ConfettiOverlay active={confettiActive} onDone={() => setConfettiActive(false)} />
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
          <span className="text-white/50 text-xs font-mono">{(isReveal ? decodeSlide(currentSlide).h : currentSlide) + 1} / {totalCount}</span>
        </div>
        <button
          className="bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg text-white text-lg w-10 h-10 flex items-center justify-center cursor-pointer"
          onClick={() => {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => { })
            else document.documentElement.requestFullscreen?.().catch(() => { })
          }}
          title="Alternar pantalla completa"
        >
          ⛶
        </button>
      </div>
    </div>
  )
}
