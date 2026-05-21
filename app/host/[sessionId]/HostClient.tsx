'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import Link from 'next/link'
import type { Session, Slide, Poll } from '@/lib/supabase/types'
import { useSlideSync } from '@/hooks/useSlideSync'
import { usePoll } from '@/hooks/usePoll'
import { useReactions } from '@/hooks/useReactions'
import { fireReaction } from '@/components/shared/ReactionOverlay'
import ReactionOverlay from '@/components/shared/ReactionOverlay'
import ConfettiOverlay from '@/components/shared/ConfettiOverlay'
import QRDisplay from '@/components/host/QRDisplay'
import GuestStats from '@/components/host/GuestStats'
import PollManager from '@/components/host/PollManager'
import { Button, buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { buildIframeContent, injectRevealBridge, decodeSlide } from '@/lib/presentation'
import { createClient } from '@/lib/supabase/client'

interface Props {
  session: Session
  slides: Slide[]
  initialPolls: Poll[]
}

async function generateSessionPassword(): Promise<string> {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const arr = new Uint8Array(8)
  crypto.getRandomValues(arr)
  return Array.from(arr, b => chars[b % chars.length]).join('')
}

export default function HostClient({ session, slides, initialPolls }: Props) {
  const [sessionStatus, setSessionStatus] = useState(session.status)
  const [isPublic, setIsPublic]         = useState(session.is_public ?? true)
  const [joinPassword, setJoinPassword] = useState(session.join_password ?? null)
  const [regenerating, setRegenerating] = useState(false)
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

  // ── Confetti ─────────────────────────────────────────────────────────────
  const [confettiActive, setConfettiActive] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const confettiCtrlRef = useRef<any>(null)
  // 1-based slide number that auto-fires confetti (null = disabled)
  const [confettiSlide, setConfettiSlide] = useState<number | null>(
    session.confetti_slide ?? null,
  )
  const confettiSlideRef = useRef(confettiSlide)
  useEffect(() => { confettiSlideRef.current = confettiSlide }, [confettiSlide])
  const confettiFiredRef = useRef<number | null>(null) // track last slide that fired to avoid re-fires

  // ── Slide input ───────────────────────────────────────────────────────────
  const [slideInputActive, setSlideInputActive] = useState(false)
  const [slideInputVal, setSlideInputVal] = useState('')
  const slideInputRef = useRef<HTMLInputElement>(null)

  // ── Speaker notes ─────────────────────────────────────────────────────────
  const [slideNotes, setSlideNotes] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    slides.forEach(sl => { if (sl.notes) map[sl.id] = sl.notes })
    return map
  })
  const notesSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isReveal = slides.length === 1 && (slides[0]?.content?.includes('reveal.js') ?? false)
  const isRevealRef = useRef(isReveal)

  const { currentSlide, setCurrentSlide } = useSlideSync(session.id, session.current_slide)
  const currentSlideRef = useRef(currentSlide)
  useEffect(() => { currentSlideRef.current = currentSlide }, [currentSlide])

  // For Reveal: track {h,v} position decoded from currentSlide
  const [revealPos, setRevealPos] = useState(() => decodeSlide(session.current_slide))
  const revealPosRef = useRef(revealPos)
  useEffect(() => { revealPosRef.current = revealPos }, [revealPos])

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

  // ── Reveal.js iframe message bridge ──────────────────────────────────────
  useEffect(() => {
    if (!isReveal) return
    function handleMessage(e: MessageEvent) {
      if (e.source !== iframeRef.current?.contentWindow) return
      const d = e.data
      if (d?.type === 'slidesync-ready') {
        if (d.total) setRevealTotal(d.total)
        const pos = revealPosRef.current
        iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', h: pos.h, v: pos.v, f: pos.f }, '*')
      }
      if (d?.type === 'slidesync-changed') {
        const { h, v, f, encoded, total } = d as { h: number; v: number; f?: number; encoded: number; total?: number }
        if (total) setRevealTotal(total)
        setRevealPos({ h, v, f: f ?? -1 })
        setCurrentSlide(encoded)
        maybeFireConfetti(h + 1)
        // Persist to DB so guests sync
        void fetch(`/api/sessions/${session.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ current_slide: encoded }),
        })
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isReveal, session.id, setCurrentSlide])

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
        if (isRevealRef.current) {
          iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-next' }, '*')
        } else {
          void goToSlideRef.current?.(currentSlideRef.current + 1)
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        if (isRevealRef.current) {
          iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-prev' }, '*')
        } else {
          void goToSlideRef.current?.(currentSlideRef.current - 1)
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // ── Reactions + confetti control channel ──────────────────────────────────
  useEffect(() => {
    const supabase = createClient()
    const ch = supabase.channel(`reactions-ctrl:${session.id}`)
    ch.subscribe()
    reactionsCtrlRef.current = ch
    confettiCtrlRef.current = ch   // reuse same channel
    return () => {
      reactionsCtrlRef.current = null
      confettiCtrlRef.current = null
      supabase.removeChannel(ch)
    }
  }, [session.id])

  // For Reveal: nav goes through iframe (bridge fires slidesync-changed → updates DB).
  // For regular slides: direct index update.
  function revealNavigate(dir: 'next' | 'prev') {
    iframeRef.current?.contentWindow?.postMessage({ type: `slidesync-${dir}` }, '*')
  }

  async function goToSlide(index: number) {
    if (isReveal) { revealNavigate(index > currentSlideRef.current ? 'next' : 'prev'); return }
    const prev = currentSlideRef.current
    const clamped = Math.max(0, Math.min(index, totalCount - 1))
    if (clamped === prev) return
    setCurrentSlide(clamped)
    maybeFireConfetti(clamped + 1)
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
    const next = sessionStatus === 'waiting' ? 'live' : sessionStatus === 'live' ? 'ended' : 'waiting'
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

  async function launchConfetti() {
    setConfettiActive(true)
    try {
      await confettiCtrlRef.current?.send({
        type: 'broadcast', event: 'confetti', payload: { active: true },
      })
    } catch { /* ignore */ }
  }

  function maybeFireConfetti(slideNumber1Based: number) {
    const target = confettiSlideRef.current
    if (target === null || target !== slideNumber1Based) return
    if (confettiFiredRef.current === slideNumber1Based) return // already fired this session
    confettiFiredRef.current = slideNumber1Based
    setConfettiActive(true)
    void confettiCtrlRef.current?.send({
      type: 'broadcast', event: 'confetti', payload: { active: true },
    })
  }

  function saveConfettiSlide(val: number | null) {
    setConfettiSlide(val)
    confettiFiredRef.current = null // reset so it can fire again if slide changes
    void fetch(`/api/sessions/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confetti_slide: val }),
    })
  }

  async function togglePrivacy() {
    const next = !isPublic
    const newPassword = next ? null : await generateSessionPassword()
    setIsPublic(next)
    setJoinPassword(newPassword)
    void fetch(`/api/sessions/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_public: next, join_password: newPassword }),
    })
  }

  async function regeneratePassword() {
    if (isPublic) return
    setRegenerating(true)
    const newPassword = await generateSessionPassword()
    setJoinPassword(newPassword)
    await fetch(`/api/sessions/${session.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ join_password: newPassword }),
    })
    setRegenerating(false)
  }

  function saveNotes(slideId: string, notes: string) {
    setSlideNotes(prev => ({ ...prev, [slideId]: notes }))
    if (notesSaveTimer.current) clearTimeout(notesSaveTimer.current)
    notesSaveTimer.current = setTimeout(() => {
      void fetch(`/api/slides/${slideId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notes || null }),
      })
    }, 600)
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
      <ConfettiOverlay active={confettiActive} onDone={() => setConfettiActive(false)} />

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
            size="sm"
            variant="ghost"
            onClick={launchConfetti}
            title="Lanzar confeti para todos"
          >
            🎉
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
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#475569] text-sm">
              Sin slides
            </div>
          )}

          {/* Navigation bar */}
          <div className="flex items-center justify-center gap-3 px-5 py-2.5 border-t border-white/9 shrink-0 bg-[#0d0d1a]">
            {/* Reset to first */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => isReveal
                ? iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', h: 0, v: 0, f: -1 }, '*')
                : goToSlide(0)}
              disabled={!isReveal && currentSlide === 0}
              title="Volver al inicio"
              className="text-xs"
            >
              ⏮
            </Button>
            <Button
              variant="secondary"
              onClick={() => isReveal ? revealNavigate('prev') : goToSlide(currentSlide - 1)}
              disabled={!isReveal && currentSlide === 0}
              className="min-w-12"
              aria-label="Anterior"
            >
              ←
            </Button>

            {/* Slide counter / input */}
            <div className="flex items-center gap-1 font-mono text-sm min-w-24 justify-center">
              {slideInputActive ? (
                <input
                  ref={slideInputRef}
                  type="number"
                  min={1}
                  max={totalCount}
                  value={slideInputVal}
                  onChange={e => setSlideInputVal(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      const n = parseInt(slideInputVal, 10)
                      if (!isNaN(n) && n >= 1 && n <= totalCount) {
                        if (isReveal) {
                          iframeRef.current?.contentWindow?.postMessage({ type: 'slidesync-goto', h: n - 1, v: 0, f: -1 }, '*')
                        } else {
                          void goToSlide(n - 1)
                        }
                      }
                      setSlideInputActive(false)
                    }
                    if (e.key === 'Escape') setSlideInputActive(false)
                  }}
                  onBlur={() => setSlideInputActive(false)}
                  className="w-14 text-center bg-white/10 border border-[#7c3aed]/60 rounded px-1 py-0.5 text-[#f1f5f9] text-sm font-bold focus:outline-none"
                  autoFocus
                />
              ) : (
                <button
                  onClick={() => {
                    const cur = isReveal ? revealPos.h + 1 : currentSlide + 1
                    setSlideInputVal(String(cur))
                    setSlideInputActive(true)
                    setTimeout(() => slideInputRef.current?.select(), 0)
                  }}
                  className="font-bold text-[#f1f5f9] hover:text-[#a78bfa] transition-colors cursor-pointer bg-transparent border-none"
                  title="Clic para ir a diapositiva"
                >
                  {isReveal
                    ? <>{revealPos.h + 1}{revealPos.v > 0 && <span className="text-[#7c3aed]">.{revealPos.v + 1}</span>}</>
                    : currentSlide + 1}
                </button>
              )}
              <span className="text-[#475569]">/</span>
              <span className="text-[#94a3b8]">{totalCount}</span>
            </div>

            <Button
              variant="secondary"
              onClick={() => isReveal ? revealNavigate('next') : goToSlide(currentSlide + 1)}
              disabled={!isReveal && currentSlide >= totalCount - 1}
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
              {/* Privacy toggle */}
              <div className="flex flex-col gap-2 w-full mt-1">
                <button
                  onClick={togglePrivacy}
                  className="flex items-center justify-between w-full rounded-xl px-3 py-2 transition-colors"
                  style={{
                    background: isPublic ? 'rgba(255,255,255,0.04)' : 'rgba(239,68,68,0.08)',
                    border: isPublic ? '1px solid rgba(255,255,255,0.09)' : '1px solid rgba(239,68,68,0.25)',
                  }}
                >
                  <span className="text-xs font-semibold" style={{ color: isPublic ? '#94a3b8' : '#f87171' }}>
                    {isPublic ? '🌐 Sesión pública' : '🔐 Sesión privada'}
                  </span>
                  <div className="relative w-8 h-5 rounded-full transition-colors" style={{ background: isPublic ? 'rgba(255,255,255,0.15)' : 'rgba(239,68,68,0.7)' }}>
                    <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: isPublic ? 2 : 16 }} />
                  </div>
                </button>

                {!isPublic && joinPassword && (
                  <div className="flex flex-col gap-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#ef4444]">Contraseña</p>
                    <div className="flex items-center gap-2 bg-white/5 border border-red-500/20 rounded-lg px-3 py-1.5">
                      <span className="font-mono text-sm font-bold text-[#f87171] tracking-widest flex-1">
                        {joinPassword}
                      </span>
                      <button
                        onClick={() => navigator.clipboard?.writeText(joinPassword)}
                        className="text-[#475569] hover:text-[#94a3b8] text-xs shrink-0"
                        title="Copiar"
                      >
                        📋
                      </button>
                      <button
                        onClick={regeneratePassword}
                        disabled={regenerating}
                        className="text-[#475569] hover:text-[#94a3b8] text-xs shrink-0"
                        title="Regenerar contraseña"
                      >
                        {regenerating ? '⏳' : '🔄'}
                      </button>
                    </div>
                    <p className="text-[10px] text-[#475569]">Comparte solo con tus alumnos.</p>
                  </div>
                )}
              </div>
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

            {/* ── Confetti config ── */}
            <>
              <div className="h-px bg-white/9" />
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                  🎉 Confeti automático
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={totalCount}
                    placeholder="Nº slide"
                    value={confettiSlide ?? ''}
                    onChange={e => {
                      const v = e.target.value === '' ? null : parseInt(e.target.value, 10)
                      saveConfettiSlide(isNaN(v as number) ? null : v)
                    }}
                    className="w-24 rounded-lg bg-white/5 border border-white/10 text-[#cbd5e1] text-xs p-2 focus:outline-none focus:border-[#7c3aed]/60 transition-colors"
                  />
                  {confettiSlide !== null && (
                    <button
                      onClick={() => saveConfettiSlide(null)}
                      className="text-[#475569] hover:text-[#94a3b8] text-xs transition-colors"
                      title="Quitar"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-[#334155]">
                  {confettiSlide
                    ? `Se lanza al llegar a la diapositiva ${confettiSlide}.`
                    : 'Sin confeti automático. Deja vacío o pon el número de slide.'}
                </p>
              </div>
            </>

            {/* ── Speaker Notes ── */}
            {slideForDisplay && (
              <>
                <div className="h-px bg-white/9" />
                <div className="flex flex-col gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                    📝 Notas del orador
                  </p>
                  <textarea
                    value={slideNotes[slideForDisplay.id] ?? ''}
                    onChange={e => saveNotes(slideForDisplay.id, e.target.value)}
                    placeholder={`Notas para slide ${currentSlide + 1}…`}
                    rows={5}
                    className="w-full resize-none rounded-lg bg-white/5 border border-white/10 text-[#cbd5e1] text-xs p-2.5 placeholder:text-[#334155] focus:outline-none focus:border-[#7c3aed]/60 transition-colors"
                  />
                  <p className="text-[10px] text-[#334155]">Solo visible para el host. Se guarda automáticamente.</p>
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
