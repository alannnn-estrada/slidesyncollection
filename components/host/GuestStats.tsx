'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Guest } from '@/lib/supabase/types'

const ACTIVE_THRESHOLD_MS = 90_000 // 90 s — 60s heartbeat + 30s grace

function timeAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
  if (diff < 5) return 'ahora'
  if (diff < 60) return `hace ${diff}s`
  if (diff < 3600) return `hace ${Math.floor(diff / 60)}min`
  return `hace ${Math.floor(diff / 3600)}h`
}

function isActive(lastSeen: string): boolean {
  return Date.now() - new Date(lastSeen).getTime() < ACTIVE_THRESHOLD_MS
}

export default function GuestStats({ sessionId }: { sessionId: string }) {
  const [guests, setGuests] = useState<Guest[]>([])
  const [showPanel, setShowPanel] = useState(false)
  const [tick, setTick] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)

  // Recompute "active" labels every 30 s without refetching
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const supabase = createClient()

    // Initial fetch — all guests for this session, newest first
    supabase
      .from('guests')
      .select('*')
      .eq('session_id', sessionId)
      .order('joined_at', { ascending: false })
      .then(({ data }) => { if (data) setGuests(data as Guest[]) })

    const channel = supabase
      .channel(`guest-stats:${sessionId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'guests', filter: `session_id=eq.${sessionId}` },
        (payload: { new: Guest }) => {
          setGuests(prev => [payload.new, ...prev])
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'guests', filter: `session_id=eq.${sessionId}` },
        (payload: { new: Guest }) => {
          setGuests(prev => prev.map(g => g.id === payload.new.id ? payload.new : g))
        },
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [sessionId])

  // Close panel when clicking outside
  useEffect(() => {
    if (!showPanel) return
    function onMouseDown(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setShowPanel(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [showPanel])

  // suppress tick lint warning — used to force re-render for time display
  void tick

  const activeCount = guests.filter(g => isActive(g.last_seen)).length
  const totalCount = guests.length

  return (
    <div ref={panelRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setShowPanel(v => !v)}
        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
        title="Ver historial de alumnos"
      >
        <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
        <span className="text-sm font-medium tabular-nums">
          {activeCount}
          <span className="text-white/35 font-normal"> / {totalCount}</span>
        </span>
        <span className="text-white/30 text-xs">alumnos</span>
      </button>

      {showPanel && (
        <div
          className="absolute right-0 top-full mt-1.5 w-76 z-50 rounded-xl border border-white/10 bg-[#0d0d1f] shadow-2xl overflow-hidden"
          style={{ minWidth: 280 }}
        >
          {/* Panel header */}
          <div className="px-3 py-2.5 border-b border-white/8 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/40">
              Historial de alumnos
            </span>
            <div className="flex items-center gap-3 text-xs text-white/30 shrink-0">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
                {activeCount} activos
              </span>
              <span>{totalCount} total</span>
            </div>
          </div>

          {/* Guest list */}
          <div className="max-h-72 overflow-y-auto">
            {totalCount === 0 ? (
              <p className="text-center text-white/25 text-sm py-8">Sin alumnos todavía</p>
            ) : (
              guests.map((g, idx) => {
                const active = isActive(g.last_seen)
                return (
                  <div
                    key={g.id}
                    className="flex items-center gap-2.5 px-3 py-2 border-b border-white/5 last:border-0 hover:bg-white/3 transition-colors"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? 'bg-green-400' : 'bg-white/15'}`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white/80 truncate leading-tight">
                        {g.nickname || `Alumno ${totalCount - idx}`}
                      </p>
                      <p className="text-[11px] text-white/30 leading-tight mt-0.5">
                        {active
                          ? `Entró ${timeAgo(g.joined_at)} · activo ahora`
                          : `Entró ${timeAgo(g.joined_at)} · visto ${timeAgo(g.last_seen)}`
                        }
                      </p>
                    </div>
                    {active && (
                      <span className="text-[10px] font-medium text-green-400/70 shrink-0">en línea</span>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {totalCount > 0 && (
            <div className="px-3 py-2 border-t border-white/8 text-center">
              <span className="text-[11px] text-white/20">
                Activo = visto en los últimos 90 s
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
