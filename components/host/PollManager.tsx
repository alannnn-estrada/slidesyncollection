'use client'

import { useState, useRef } from 'react'
import type { Poll } from '@/lib/supabase/types'

interface Props {
  sessionId: string
  currentSlide: number
  totalSlides: number
  polls: Poll[]
  activePollId: string | null
  onPollCreated: (poll: Poll) => void
  onActivate: (pollId: string, active: boolean) => void
  onPollDeleted: (pollId: string) => void
  pollResults: Record<string, { counts: Record<string, number>; total: number }>
}

export default function PollManager({
  sessionId, currentSlide, totalSlides, polls, activePollId, onPollCreated, onActivate, onPollDeleted, pollResults
}: Props) {
  const [creating, setCreating] = useState(false)
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [slideIndex, setSlideIndex] = useState<string>(String(currentSlide + 1))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function createPoll() {
    const validOpts = options.filter(Boolean)
    if (!question || validOpts.length < 2) { setError('Ingresa pregunta y al menos 2 opciones'); return }
    setSaving(true)
    setError('')
    const si = slideIndex.trim() === '' ? null : parseInt(slideIndex, 10) - 1
    const res = await fetch('/api/polls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: sessionId,
        question,
        options: validOpts.map((text, i) => ({ id: String(i), text })),
        slide_index: isNaN(si as number) ? null : si,
      }),
    })
    if (res.ok) {
      const { poll } = await res.json()
      onPollCreated(poll)
      setQuestion('')
      setOptions(['', ''])
      setSlideIndex(String(currentSlide + 1))
      setCreating(false)
    } else {
      setError('Error al crear encuesta')
    }
    setSaving(false)
  }

  // Group polls by slide assignment
  const pollsForCurrentSlide = polls.filter(p => p.slide_index === currentSlide)
  const otherPolls = polls.filter(p => p.slide_index !== currentSlide)

  return (
    <div className="pm-root">
      <div className="pm-header">
        <h3 className="pm-title">Encuestas</h3>
        <button
          onClick={() => { setCreating(v => !v); setSlideIndex(String(currentSlide + 1)) }}
          className="btn btn-primary btn-sm"
        >
          {creating ? 'Cancelar' : '+ Nueva'}
        </button>
      </div>

      {creating && (
        <div className="pm-create">
          <div>
            <label className="field-label">Pregunta</label>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="¿Qué tipo de interpolación usamos?"
              className="input"
            />
          </div>

          <div>
            <label className="field-label">Opciones</label>
            <div className="pm-options">
              {options.map((opt, i) => (
                <div key={i} className="pm-option-row">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...options]
                      next[i] = e.target.value
                      setOptions(next)
                    }}
                    placeholder={`Opción ${i + 1}`}
                    className="input"
                    style={{ flex: 1 }}
                  />
                  {options.length > 2 && (
                    <button
                      onClick={() => setOptions(options.filter((_, j) => j !== i))}
                      className="btn btn-danger btn-sm btn-icon"
                      style={{ width: 30, height: 30, flexShrink: 0 }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {options.length < 4 && (
                <button onClick={() => setOptions([...options, ''])} className="btn btn-ghost btn-sm">
                  + Agregar opción
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="field-label">Mostrar en diapositiva</label>
            <div className="pm-slide-input">
              <input
                type="number"
                min={1}
                max={totalSlides}
                value={slideIndex}
                onChange={(e) => setSlideIndex(e.target.value)}
                placeholder="Número (1 = primera)"
                className="input"
                style={{ flex: 1 }}
              />
              <button
                onClick={() => setSlideIndex(String(currentSlide + 1))}
                className="btn btn-secondary btn-sm"
                title="Usar slide actual"
              >
                Actual ({currentSlide + 1})
              </button>
            </div>
            <p className="pm-hint">Dejar vacío para activar manualmente</p>
          </div>

          {error && <div className="alert-error">{error}</div>}

          <button
            onClick={createPoll}
            disabled={saving}
            className="btn btn-primary"
            style={{ width: '100%' }}
          >
            {saving
              ? <><span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> Creando…</>
              : 'Crear encuesta'}
          </button>
        </div>
      )}

      {/* Polls for current slide */}
      {pollsForCurrentSlide.length > 0 && (
        <div>
          <p className="pm-group-label">Slide {currentSlide + 1}</p>
          {pollsForCurrentSlide.map(poll => (
            <PollCard
              key={poll.id}
              poll={poll}
              activePollId={activePollId}
              onActivate={onActivate}
              onDelete={onPollDeleted}
              results={pollResults[poll.id]}
            />
          ))}
        </div>
      )}

      {/* Other polls */}
      {otherPolls.length > 0 && (
        <div>
          {pollsForCurrentSlide.length > 0 && <p className="pm-group-label" style={{ marginTop: 12 }}>Otras</p>}
          {otherPolls.map(poll => (
            <PollCard
              key={poll.id}
              poll={poll}
              activePollId={activePollId}
              onActivate={onActivate}
              onDelete={onPollDeleted}
              results={pollResults[poll.id]}
            />
          ))}
        </div>
      )}

      {polls.length === 0 && !creating && (
        <div className="pm-empty">
          <p>Sin encuestas todavía.</p>
          <p>Crea una y asígnala a un slide.</p>
        </div>
      )}

      <style jsx>{`
        .pm-root { display: flex; flex-direction: column; gap: 12px; }
        .pm-header { display: flex; align-items: center; justify-content: space-between; }
        .pm-title { font-size: 13px; font-weight: 600; color: var(--text-2); text-transform: uppercase; letter-spacing: 0.05em; }
        .pm-create {
          background: var(--surface);
          border: 1px solid var(--border-2);
          border-radius: var(--radius-lg);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .pm-options { display: flex; flex-direction: column; gap: 8px; }
        .pm-option-row { display: flex; gap: 8px; align-items: center; }
        .pm-slide-input { display: flex; gap: 8px; align-items: center; }
        .pm-hint { font-size: 11px; color: var(--muted); margin-top: 4px; }
        .pm-group-label {
          font-size: 11px;
          font-weight: 600;
          color: var(--muted);
          text-transform: uppercase;
          letter-spacing: 0.06em;
          margin-bottom: 6px;
          padding: 0 2px;
        }
        .pm-empty {
          text-align: center;
          padding: 24px 16px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.6;
          background: var(--surface);
          border: 1px dashed var(--border);
          border-radius: var(--radius);
        }
      `}</style>
    </div>
  )
}

function PollCard({
  poll, activePollId, onActivate, onDelete, results,
}: {
  poll: Poll
  activePollId: string | null
  onActivate: (id: string, active: boolean) => void
  onDelete: (id: string) => void
  results?: { counts: Record<string, number>; total: number }
}) {
  const isActive = poll.id === activePollId
  const [confirmDel, setConfirmDel] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function startDelete() {
    setConfirmDel(true)
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    confirmTimer.current = setTimeout(() => setConfirmDel(false), 3000)
  }

  async function doDelete() {
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    setDeleting(true)
    try {
      await fetch(`/api/polls/${poll.id}`, { method: 'DELETE' })
      onDelete(poll.id)
    } catch {
      setDeleting(false)
      setConfirmDel(false)
    }
  }

  return (
    <div className={`pc-root ${isActive ? 'pc-active' : ''}`}>
      <div className="pc-top">
        <p className="pc-question">{poll.question}</p>
        <div className="pc-actions">
          {poll.slide_index !== null && (
            <span className="badge badge-purple" style={{ fontSize: 10 }}>#{(poll.slide_index ?? 0) + 1}</span>
          )}
          {confirmDel ? (
            <>
              <button
                onClick={() => { if (confirmTimer.current) clearTimeout(confirmTimer.current); setConfirmDel(false) }}
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 8px', fontSize: 11 }}
              >
                Cancelar
              </button>
              <button
                onClick={doDelete}
                disabled={deleting}
                className="btn btn-danger btn-sm"
                style={{ padding: '2px 8px', fontSize: 11 }}
              >
                {deleting ? '…' : '¿Borrar?'}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onActivate(poll.id, !isActive)}
                className={`btn btn-sm ${isActive ? 'btn-danger' : 'btn-secondary'}`}
              >
                {isActive ? '⏸ Pausar' : '▶ Activar'}
              </button>
              <button
                onClick={startDelete}
                className="btn btn-ghost btn-sm btn-icon"
                title="Eliminar encuesta"
                style={{ width: 28, height: 28, flexShrink: 0 }}
              >
                🗑
              </button>
            </>
          )}
        </div>
      </div>

      {results && (
        <div className="pc-results">
          {(poll.options as { id: string; text: string }[]).map((opt) => {
            const votes = results.counts[opt.id] ?? 0
            const pct = results.total > 0 ? Math.round((votes / results.total) * 100) : 0
            return (
              <div key={opt.id} className="pc-bar-row">
                <div className="pc-bar-header">
                  <span>{opt.text}</span>
                  <span>{pct}% · {votes}</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
          <p className="pc-total">{results.total} respuestas</p>
        </div>
      )}

      <style jsx>{`
        .pc-root {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 12px;
          margin-bottom: 8px;
          transition: border-color 0.2s;
        }
        .pc-root.pc-active {
          border-color: rgba(124,58,237,0.4);
          background: rgba(124,58,237,0.06);
        }
        .pc-top {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          justify-content: space-between;
        }
        .pc-question {
          font-size: 13px;
          font-weight: 500;
          line-height: 1.4;
          flex: 1;
        }
        .pc-actions { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
        .pc-results { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
        .pc-bar-row { display: flex; flex-direction: column; gap: 3px; }
        .pc-bar-header {
          display: flex;
          justify-content: space-between;
          font-size: 11px;
          color: var(--text-2);
        }
        .pc-total { font-size: 11px; color: var(--muted); text-align: right; }
      `}</style>
    </div>
  )
}
