'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import type { Session, Slide } from '@/lib/supabase/types'
import { useSlideSync } from '@/hooks/useSlideSync'
import { useReactions } from '@/hooks/useReactions'
import { usePoll } from '@/hooks/usePoll'
import { useGuest } from '@/hooks/useGuest'
import { fireReaction } from '@/components/shared/ReactionOverlay'
import ReactionOverlay from '@/components/shared/ReactionOverlay'
import ConfettiOverlay from '@/components/shared/ConfettiOverlay'
import ReactionBar from '@/components/guest/ReactionBar'
import PollVote from '@/components/guest/PollVote'
import WaitingRoom from '@/components/guest/WaitingRoom'
import PasswordGate from '@/components/guest/PasswordGate'
import EndlessRunner from '@/components/game/EndlessRunner'
import CatCatcher from '@/components/game/CatCatcher'
import CatJump from '@/components/game/CatJump'
import CatLoader from '@/components/shared/CatLoader'
import CatGraduate from '@/components/shared/CatGraduate'
import { createClient } from '@/lib/supabase/client'
import { buildIframeContent, injectRevealBridge, decodeSlide } from '@/lib/presentation'

interface Props { session: Session; slides: Slide[] }

export default function GuestClient({ session, slides }: Props) {
  // Password gate — skip if session is public or already validated this browser session
  const [passwordOk, setPasswordOk] = useState(() => {
    if (session.is_public) return true
    try { return sessionStorage.getItem(`pwd_ok_${session.id}`) === '1' } catch { return false }
  })

  const [liveStatus, setLiveStatus] = useState(session.status)
  const [showGame, setShowGame] = useState(false)
  const [activeGame, setActiveGame] = useState<'runner' | 'catcher' | 'jump' | null>(null)
  const [votedPolls, setVotedPolls] = useState<Set<string>>(new Set())
  const [confettiActive, setConfettiActive] = useState(false)
  const [isOffline, setIsOffline] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const guestRootRef = useRef<HTMLDivElement>(null)

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      guestRootRef.current?.requestFullscreen().catch(() => { })
    } else {
      document.exitFullscreen().catch(() => { })
    }
  }

  useEffect(() => {
    function onFsChange() { setIsFullscreen(!!document.fullscreenElement) }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const { guest, loading: guestLoading } = useGuest(session.id)
  const { currentSlide } = useSlideSync(session.id, session.current_slide, {
    onStatusChange: (status) => setLiveStatus(status as Session['status']),
  })
  const currentSlideRef = useRef(currentSlide)
  useEffect(() => { currentSlideRef.current = currentSlide }, [currentSlide])
  const { activePoll } = usePoll(session.id)

  const isReveal = slides.length === 1 && (slides[0]?.content?.includes('reveal.js') ?? false)
  const [revealTotal, setRevealTotal] = useState<number | null>(null)
  const totalCount = (isReveal && revealTotal !== null) ? revealTotal : (isReveal ? session.total_slides : slides.length)

  const slideForDisplay = isReveal ? slides[0] : slides[Math.min(currentSlide, slides.length - 1)]
  const iframeSrcDoc = isReveal && slideForDisplay
    ? injectRevealBridge(slideForDisplay.content)
    : slideForDisplay ? buildIframeContent(slideForDisplay.content) : undefined

  const handleRemoteReaction = useCallback((emoji: string) => {
    fireReaction(emoji, session.id)
  }, [session.id])
  useReactions(session.id, handleRemoteReaction)

  // Confetti broadcast subscription
  useEffect(() => {
    const supabase = createClient()
    const ch = supabase.channel(`reactions-ctrl:${session.id}`)
      .on('broadcast', { event: 'confetti' }, () => {
        setConfettiActive(true)
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [session.id])

  // Auto-confetti when session ends
  useEffect(() => {
    if (liveStatus === 'ended') setConfettiActive(true)
  }, [liveStatus])

  // Offline detection
  useEffect(() => {
    function onOffline() { setIsOffline(true) }
    function onOnline() { setIsOffline(false) }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  // Track mobile breakpoint for responsive rendering
  useEffect(() => {
    function onResize() {
      try { setIsMobile(window.matchMedia('(max-width: 640px)').matches) } catch { setIsMobile(false) }
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Track fullscreen state for guest root
  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(document.fullscreenElement === guestRootRef.current)
    }
    window.addEventListener('fullscreenchange', onFsChange)
    return () => window.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // Cache slides to localStorage for offline use
  useEffect(() => {
    if (slides.length === 0) return
    try {
      localStorage.setItem(
        `slides_cache_${session.id}`,
        JSON.stringify({ slides, savedAt: Date.now() }),
      )
    } catch { /* storage quota exceeded — ignore */ }
  }, [slides, session.id])

  // Forward currentSlide to Reveal.js iframe using decoded {h,v}
  useEffect(() => {
    if (!isReveal) return
    const { h, v, f } = decodeSlide(currentSlide)
    iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', h, v, f }, '*')
  }, [currentSlide, isReveal])

  // Handle messages from Reveal iframe
  useEffect(() => {
    if (!isReveal) return
    function handleMessage(e: MessageEvent) {
      if (e.source !== iframeRef.current?.contentWindow) return
      if (e.data?.type === 'slidesync-ready') {
        setRevealTotal(e.data.total)
        const { h, v, f } = decodeSlide(currentSlideRef.current)
          ; (e.source as Window).postMessage({ type: 'slidesync-goto', h, v, f }, '*')
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isReveal])

  if (!passwordOk) {
    return (
      <PasswordGate
        sessionId={session.id}
        sessionTitle={session.title}
        onSuccess={() => setPasswordOk(true)}
      />
    )
  }

  if (guestLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CatLoader label="Conectando…" size="lg" />
      </div>
    )
  }

  if (liveStatus === 'waiting') {
    return <WaitingRoom session={session} guestCount={0} onPlayGame={() => setShowGame(true)} showGame={showGame} />
  }

  if (liveStatus === 'ended') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <CatGraduate />
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>¡Sesión terminada!</h1>
          <p style={{ color: 'var(--text-2)', fontSize: 14 }}>Gracias por participar. 🎓</p>
        </div>
      </div>
    )
  }

  return (
    <div ref={guestRootRef} className={`guest-root ${showGame ? 'split' : ''}`}>
      <ReactionOverlay sessionId={session.id} />
      <ConfettiOverlay active={confettiActive} onDone={() => setConfettiActive(false)} />

      {/* Offline banner */}
      {isOffline && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
          background: 'rgba(234,88,12,0.92)', color: '#fff',
          fontSize: 12, fontWeight: 600, textAlign: 'center',
          padding: '6px 16px', backdropFilter: 'blur(4px)',
        }}>
          📡 Sin conexión — mostrando último estado guardado
        </div>
      )}

      {/* Slide panel */}
      <div className="guest-slide-panel">
        <div className="guest-slide-area" style={{ position: 'relative' }}>
          {iframeSrcDoc ? (
            <>
              <iframe
                ref={iframeRef}
                srcDoc={iframeSrcDoc}
                key={isReveal ? 'reveal' : currentSlide}
                className="guest-iframe"
                sandbox="allow-scripts allow-forms allow-popups"
                title={`Slide ${currentSlide + 1}`}
              />
              {/* Pointer blocker — guests can't interact with Reveal directly */}
              <div style={{ position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'all' }} />
            </>
          ) : (
            <div className="slide-waiting">Esperando slide…</div>
          )}
        </div>

        {/* Poll overlay over slide */}
        {activePoll && guest && !votedPolls.has(activePoll.id) && (
          <PollVote
            poll={activePoll}
            guestId={guest.id}
            onVoted={() => setVotedPolls(prev => new Set([...prev, activePoll.id]))}
          />
        )}

        {/* Bottom bar (only shown in full-slide mode) */}
        {!showGame && (
          <div className="guest-bar" style={{ zIndex: 1000, position: 'relative' }}>
            {/* Left controls: always show play button; hide slide counter on small screens */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-2)', display: isMobile ? 'none' : 'inline' }}>
                {(isReveal ? decodeSlide(currentSlide).h : currentSlide) + 1}/{totalCount}
              </span>
              <button
                onClick={() => setShowGame(true)}
                className="btn btn-secondary btn-sm"
                style={{ gap: 6 }}
              >
                🎮 Jugar
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'flex-end' }}>
              {guest && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    ...(isMobile
                      ? { overflowX: 'auto', WebkitOverflowScrolling: 'touch', maxWidth: 'calc(100vw - 80px)', flexShrink: 1 }
                      : { flexShrink: 0 }),
                  }}
                >
                  <ReactionBar sessionId={session.id} guestId={guest.id} compact={isMobile} />
                </div>
              )}

              <div style={{ flexShrink: 0 }}>
                <button
                  onClick={() => {
                    if (document.fullscreenElement) document.exitFullscreen().catch(() => { })
                    else guestRootRef.current?.requestFullscreen?.().catch(() => { })
                  }}
                  className="btn btn-ghost btn-sm"
                  title="Alternar pantalla completa"
                  style={{ padding: isMobile ? '6px' : '6px 10px', fontSize: isMobile ? 16 : undefined, minWidth: 44 }}
                >
                  ⛶
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Game panel (split view) */}
      {showGame && (
        <div className="guest-game-panel">
          <div className="game-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                {activeGame === 'runner' ? '🏃 Runner'
                  : activeGame === 'catcher' ? '🐟 Pesca'
                    : activeGame === 'jump' ? '⬆ Salto'
                      : '🎮 Juegos'}
              </span>
              <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-2)' }}>
                {currentSlide + 1}/{totalCount}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {activeGame && (
                <button
                  onClick={() => setActiveGame(null)}
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '4px 10px', fontSize: 11 }}
                >
                  ← Cambiar
                </button>
              )}
              {guest && <ReactionBar sessionId={session.id} guestId={guest.id} compact />}
              <button
                onClick={() => { setShowGame(false); setActiveGame(null) }}
                className="btn btn-ghost btn-sm"
                style={{ padding: '4px 10px' }}
              >
                ✕
              </button>
            </div>
          </div>

          {activeGame === null ? (
            /* ── Game picker ── */
            <div className="game-picker">
              {([
                { id: 'runner', emoji: '🏃', label: 'Runner', desc: 'Esquiva obstáculos en 3 carriles' },
                { id: 'catcher', emoji: '🐟', label: 'Pesca', desc: 'Atrapa items que caen del cielo' },
                { id: 'jump', emoji: '⬆', label: 'Salto', desc: 'Sube lo más alto posible' },
              ] as const).map(g => (
                <button
                  key={g.id}
                  className="game-pick-card"
                  onClick={() => setActiveGame(g.id)}
                >
                  <span className="game-pick-emoji">{g.emoji}</span>
                  <div className="game-pick-info">
                    <span className="game-pick-name">{g.label}</span>
                    <span className="game-pick-desc">{g.desc}</span>
                  </div>
                  <span className="game-pick-arrow">▶</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="game-canvas-wrap">
              {activeGame === 'runner' && <EndlessRunner />}
              {activeGame === 'catcher' && <CatCatcher />}
              {activeGame === 'jump' && <CatJump />}
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        .guest-root {
          display: flex;
          flex-direction: row;
          height: 100dvh;
          overflow: hidden;
          background: var(--bg);
          position: relative;
        }
        .guest-slide-panel {
          display: flex;
          flex-direction: column;
          flex: 1;
          min-width: 0;
          position: relative;
        }
        .guest-slide-area {
          flex: 1;
          min-height: 0;
        }
        .guest-iframe {
          width: 100%;
          height: 100%;
          border: none;
          display: block;
        }
        .slide-waiting {
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--muted);
          font-size: 14px;
        }
        .guest-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 16px;
          border-top: 1px solid var(--border);
          flex-shrink: 0;
          gap: 12px;
          background: var(--bg-2);
        }
        /* Game panel */
        .guest-game-panel {
          width: 50%;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          border-left: 1px solid var(--border);
          background: #0a0a14;
          overflow: hidden;
        }
        .game-panel-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 12px;
          border-bottom: 1px solid var(--border);
          flex-shrink: 0;
        }
        .game-canvas-wrap {
          flex: 1;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px;
        }
        /* Game picker cards */
        .game-picker {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 12px;
          padding: 20px 16px;
        }
        .game-pick-card {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 14px 16px;
          border-radius: 12px;
          border: 1px solid rgba(124,58,237,0.25);
          background: rgba(124,58,237,0.07);
          cursor: pointer;
          text-align: left;
          transition: background 0.15s, border-color 0.15s, transform 0.1s;
          color: var(--text);
        }
        .game-pick-card:hover {
          background: rgba(124,58,237,0.16);
          border-color: rgba(124,58,237,0.5);
          transform: translateX(2px);
        }
        .game-pick-emoji { font-size: 28px; line-height: 1; flex-shrink: 0; }
        .game-pick-info { display: flex; flex-direction: column; gap: 2px; flex: 1; }
        .game-pick-name { font-size: 14px; font-weight: 700; color: #e2e8f0; }
        .game-pick-desc { font-size: 11px; color: var(--text-2); }
        .game-pick-arrow { font-size: 12px; color: rgba(168,85,247,0.6); flex-shrink: 0; }
        /* Mobile: stack vertically */
        @media (max-width: 640px) {
          .guest-root { flex-direction: column; }
          .guest-game-panel {
            width: 100%;
            border-left: none;
            border-top: 1px solid var(--border);
            height: 50%;
            flex-shrink: 0;
          }
          .guest-slide-panel { height: 50%; flex: none; }
        }
      `}</style>
    </div>
  )
}
