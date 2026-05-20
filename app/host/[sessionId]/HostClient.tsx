'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import type { Session, Slide, Poll } from '@/lib/supabase/types'
import { useSlideSync } from '@/hooks/useSlideSync'
import { usePoll } from '@/hooks/usePoll'
import { useReactions } from '@/hooks/useReactions'
import { fireReaction } from '@/components/shared/ReactionOverlay'
import ReactionOverlay from '@/components/shared/ReactionOverlay'
import QRDisplay from '@/components/host/QRDisplay'
import GuestStats from '@/components/host/GuestStats'
import PollManager from '@/components/host/PollManager'
import { Button, buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { buildIframeContent, injectRevealBridge } from '@/lib/presentation'
import { createClient } from '@/lib/supabase/client'

interface Props {
  session: Session
  slides: Slide[]
  initialPolls: Poll[]
}

export default function HostClient({ session, slides, initialPolls }: Props) {
  const [sessionStatus, setSessionStatus] = useState(session.status)
  const [polls, setPolls] = useState(initialPolls)
  const [pollResults, setPollResults] = useState<Record<string, { counts: Record<string, number>; total: number }>>({})
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const slideAreaRef = useRef<HTMLDivElement>(null)
  const [revealTotal, setRevealTotal] = useState<number | null>(null)
  const [reactionsEnabled, setReactionsEnabled] = useState(true)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reactionsCtrlRef = useRef<any>(null)

  const isReveal = slides.length === 1 && (slides[0]?.content?.includes('reveal.js') ?? false)

  const { currentSlide, setCurrentSlide } = useSlideSync(session.id, session.current_slide)
  const currentSlideRef = useRef(currentSlide)
  useEffect(() => { currentSlideRef.current = currentSlide }, [currentSlide])

  const totalCount = (isReveal && revealTotal !== null) ? revealTotal : (isReveal ? session.total_slides : slides.length)

  const slideForDisplay = isReveal ? slides[0] : slides[Math.min(currentSlide, slides.length - 1)]
  const iframeSrcDoc = isReveal && slideForDisplay
    ? injectRevealBridge(slideForDisplay.content)
    : slideForDisplay ? buildIframeContent(slideForDisplay.content) : undefined

  const { activePoll, results } = usePoll(session.id)

  useEffect(() => {
    if (activePoll && results) {
      const timer = window.setTimeout(() => {
        setPollResults((prev) => ({ ...prev, [activePoll.id]: results }))
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [activePoll, results])

  const handleRemoteReaction = useCallback((emoji: string) => {
    fireReaction(emoji, session.id)
  }, [session.id])
  useReactions(session.id, handleRemoteReaction)

  useEffect(() => {
    if (!isReveal) return
    iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', index: currentSlide }, '*')
  }, [currentSlide, isReveal])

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

  useEffect(() => {
    function onFsChange() { setIsFullscreen(!!document.fullscreenElement) }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  // ── Keyboard slide navigation ─────────────────────────────────────────────
  const goToSlideRef = useRef<((index: number) => Promise<void>) | null>(null)
  useEffect(() => { goToSlideRef.current = goToSlide })

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        void goToSlideRef.current?.(currentSlideRef.current + 1)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        void goToSlideRef.current?.(currentSlideRef.current - 1)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // ── Reactions control channel (broadcast toggle to projector) ─────────────
  useEffect(() => {
    const supabase = createClient()
    const ch = supabase.channel(`reactions-ctrl:${session.id}`)
    ch.subscribe()
    reactionsCtrlRef.current = ch
    return () => {
      reactionsCtrlRef.current = null
      supabase.removeChannel(ch)
    }
  }, [session.id])

  async function goToSlide(index: number) {
    const prev = currentSlideRef.current
    const clamped = Math.max(0, Math.min(index, totalCount - 1))
    if (clamped === prev) return
    setCurrentSlide(clamped)
    if (isReveal) {
      iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', index: clamped }, '*')
    }
    const pollForNew = polls.find(p => p.slide_index === clamped)
    const pollForPrev = polls.find(p => p.slide_index === prev)
    if (pollForPrev?.is_active && pollForPrev.id !== pollForNew?.id) {
      void fetch(`/api/polls/${pollForPrev.id}/activate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: false }),
      })
      setPolls(ps => ps.map(p => p.id === pollForPrev.id ? { ...p, is_active: false } : p))
    }
    if (pollForNew && !pollForNew.is_active) {
      void fetch(`/api/polls/${pollForNew.id}/activate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true }),
      })
      setPolls(ps => ps.map(p => ({
        ...p,
        is_active: p.id === pollForNew.id ? true : (p.slide_index !== null ? false : p.is_active),
      })))
    }
    await fetch(`/api/sessions/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current_slide: clamped }),
    })
  }

  async function handleTogglePoll(pollId: string, active: boolean) {
    setPolls(ps => ps.map(p => ({
      ...p,
      is_active: p.id === pollId ? active : (active ? false : p.is_active),
    })))
    try {
      const res = await fetch(`/api/polls/${pollId}/activate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active }),
      })
      if (!res.ok) {
        setPolls(ps => ps.map(p => ({
          ...p,
          is_active: p.id === pollId ? !active : p.is_active,
        })))
      }
    } catch {
      setPolls(ps => ps.map(p => ({
        ...p,
        is_active: p.id === pollId ? !active : p.is_active,
      })))
    }
  }

  async function toggleStatus() {
    const next = sessionStatus === 'waiting' ? 'live' : sessionStatus === 'live' ? 'ended' : 'live'
    const res = await fetch(`/api/sessions/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    })
    if (res.ok) setSessionStatus(next as Session['status'])
  }

  function toggleFullscreen() {
    if (isFullscreen) {
      document.exitFullscreen().catch(() => {})
    } else {
      slideAreaRef.current?.requestFullscreen().catch(() => {})
    }
  }

  async function toggleReactions() {
    const next = !reactionsEnabled
    setReactionsEnabled(next)
    try {
      await reactionsCtrlRef.current?.send({
        type: 'broadcast', event: 'ctrl', payload: { enabled: next },
      })
    } catch { /* ignore */ }
  }

  const statusVariantMap: Record<Session['status'], 'live' | 'waiting' | 'ended'> = {
    waiting: 'waiting',
    live: 'live',
    ended: 'ended',
  }
  const statusLabels: Record<Session['status'], string> = {
    waiting: 'En espera',
    live: '● En vivo',
    ended: 'Terminada',
  }

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-[#07070f]">
      <ReactionOverlay sessionId={session.id} />

      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-white/9 gap-3 shrink-0 flex-wrap bg-[#0d0d1a]">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Link href="/dashboard" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            ← Dashboard
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm font-semibold truncate max-w-50 max-md:max-w-30">
              {session.title}
            </h1>
            <Badge variant={statusVariantMap[sessionStatus]}>{statusLabels[sessionStatus]}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <GuestStats sessionId={session.id} />
          <Button
            size="sm"
            variant={sessionStatus === 'live' ? 'destructive' : 'default'}
            onClick={toggleStatus}
          >
            {sessionStatus === 'waiting' && '▶ Iniciar'}
            {sessionStatus === 'live' && '⏹ Terminar'}
            {sessionStatus === 'ended' && '↺ Reabrir'}
          </Button>
          <a
            href={`/projector/${session.id}`}
            target="_blank"
            className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }))}
            title="Abrir modo proyector"
          >
            📽 Proyector
          </a>
          <Button
            size="sm"
            variant={reactionsEnabled ? 'secondary' : 'ghost'}
            onClick={toggleReactions}
            title={reactionsEnabled ? 'Desactivar reacciones en proyector' : 'Activar reacciones en proyector'}
          >
            {reactionsEnabled ? '🎭 Reacciones' : '🚫 Reacciones'}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={toggleFullscreen}
            title="Pantalla completa"
          >
            ⛶
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setSidebarOpen(v => !v)}
            title="Toggle sidebar"
          >
            {sidebarOpen ? '⟩' : '⟨'}
          </Button>
        </div>
      </header>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden max-md:flex-col">
        {/* Slide area */}
        <div ref={slideAreaRef} className="flex flex-col flex-1 min-w-0 bg-[#050508]">
          {iframeSrcDoc ? (
            <div className="relative flex-1 min-h-0">
              <iframe
                ref={iframeRef}
                srcDoc={iframeSrcDoc}
                key={isReveal ? 'reveal' : currentSlide}
                className="absolute inset-0 w-full h-full border-none"
                sandbox="allow-scripts allow-forms allow-popups"
                title={`Slide ${currentSlide + 1}`}
              />
              {/* Pointer blocker — host controls slides via the UI, not by clicking the iframe */}
              <div className="absolute inset-0 z-10" style={{ pointerEvents: 'all' }} />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#475569] text-sm">
              Sin slides
            </div>
          )}

          {/* Navigation bar */}
          <div className="flex items-center justify-center gap-4 px-5 py-2.5 border-t border-white/9 shrink-0 bg-[#0d0d1a]">
            <Button
              variant="secondary"
              onClick={() => goToSlide(currentSlide - 1)}
              disabled={currentSlide === 0}
              className="min-w-12"
              aria-label="Anterior"
            >
              ←
            </Button>
            <div className="flex items-center gap-1 font-mono text-sm min-w-20 justify-center">
              <span className="font-bold text-[#f1f5f9]">{currentSlide + 1}</span>
              <span className="text-[#475569]">/</span>
              <span className="text-[#94a3b8]">{totalCount}</span>
            </div>
            <Button
              variant="secondary"
              onClick={() => goToSlide(currentSlide + 1)}
              disabled={currentSlide >= totalCount - 1}
              className="min-w-12"
              aria-label="Siguiente"
            >
              →
            </Button>
          </div>
        </div>

        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="w-75 shrink-0 overflow-y-auto border-l border-white/9 p-4 flex flex-col gap-4 bg-[#0d0d1a] max-md:w-full max-md:border-l-0 max-md:border-t max-md:max-h-[45vh]">
            <div className="flex flex-col items-center gap-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                Código de acceso
              </p>
              <QRDisplay code={session.code} />
            </div>

            <div className="h-px bg-white/9" />

            <PollManager
              sessionId={session.id}
              currentSlide={currentSlide}
              totalSlides={totalCount}
              polls={polls}
              activePollId={activePoll?.id ?? null}
              onPollCreated={(p) => setPolls(prev => [...prev, p])}
              onActivate={handleTogglePoll}
              onPollDeleted={(pollId) => setPolls(prev => prev.filter(p => p.id !== pollId))}
              pollResults={results && activePoll ? { [activePoll.id]: results } : pollResults}
            />
          </aside>
        )}
      </div>
    </div>
  )
}
