'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import type { Session, Slide } from '@/lib/supabase/types'
import { useSlideSync } from '@/hooks/useSlideSync'
import { useReactions } from '@/hooks/useReactions'
import { usePoll } from '@/hooks/usePoll'
import { useGuest } from '@/hooks/useGuest'
import { fireReaction } from '@/components/shared/ReactionOverlay'
import ReactionOverlay from '@/components/shared/ReactionOverlay'
import ReactionBar from '@/components/guest/ReactionBar'
import PollVote from '@/components/guest/PollVote'
import WaitingRoom from '@/components/guest/WaitingRoom'
import EndlessRunner from '@/components/game/EndlessRunner'
import { createClient } from '@/lib/supabase/client'
import { buildIframeContent, injectRevealBridge } from '@/lib/presentation'

interface Props { session: Session; slides: Slide[] }

export default function GuestClient({ session, slides }: Props) {
  const [liveStatus, setLiveStatus] = useState(session.status)
  const [showGame, setShowGame] = useState(false)
  const [votedPolls, setVotedPolls] = useState<Set<string>>(new Set())
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const { guest, loading: guestLoading } = useGuest(session.id)
  const { currentSlide } = useSlideSync(session.id, session.current_slide)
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

  // Listen for session status changes
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase.channel(`status:${session.id}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'sessions', filter: `id=eq.${session.id}`,
      }, (payload: { new: { status: string } }) => {
        setLiveStatus(payload.new.status as Session['status'])
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session.id])

  // Forward currentSlide to Reveal.js iframe
  useEffect(() => {
    if (!isReveal) return
    iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', index: currentSlide }, '*')
  }, [currentSlide, isReveal])

  // Handle slidesync-ready from either iframe
  useEffect(() => {
    if (!isReveal) return
    function handleMessage(e: MessageEvent) {
      if (e.data?.type !== 'slidesync-ready') return
      const isMain = e.source === iframeRef.current?.contentWindow
      if (isMain) {
        setRevealTotal(e.data.total)
        ;(e.source as Window).postMessage({ type: 'slidesync-goto', index: currentSlideRef.current }, '*')
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isReveal])

  if (guestLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="spinner spinner-lg" />
          <p style={{ fontSize: 14, color: 'var(--text-2)' }}>Conectando…</p>
        </div>
      </div>
    )
  }

  if (liveStatus === 'waiting') {
    return <WaitingRoom session={session} guestCount={0} onPlayGame={() => setShowGame(true)} showGame={showGame} />
  }

  if (liveStatus === 'ended') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24 }}>
        <div>
          <div style={{ fontSize: 52, marginBottom: 16 }}>🎓</div>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Sesión terminada</h1>
          <p style={{ color: 'var(--text-2)' }}>Gracias por participar.</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`guest-root ${showGame ? 'split' : ''}`}>
      <ReactionOverlay sessionId={session.id} />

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
          <div className="guest-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-2)' }}>
                {currentSlide + 1}/{totalCount}
              </span>
              <button
                onClick={() => setShowGame(true)}
                className="btn btn-secondary btn-sm"
                style={{ gap: 6 }}
              >
                🎮 Jugar
              </button>
            </div>
            {guest && <ReactionBar sessionId={session.id} guestId={guest.id} />}
          </div>
        )}
      </div>

      {/* Game panel (split view) */}
      {showGame && (
        <div className="guest-game-panel">
          <div className="game-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>🎮 Runner</span>
              <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-2)' }}>
                {currentSlide + 1}/{totalCount}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {guest && <ReactionBar sessionId={session.id} guestId={guest.id} compact />}
              <button
                onClick={() => setShowGame(false)}
                className="btn btn-ghost btn-sm"
                style={{ padding: '4px 10px' }}
              >
                ✕ Volver
              </button>
            </div>
          </div>

          <div className="game-canvas-wrap">
            <EndlessRunner />
          </div>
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
