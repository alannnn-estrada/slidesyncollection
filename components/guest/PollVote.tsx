'use client'

import { useState } from 'react'
import type { Poll } from '@/lib/supabase/types'

interface Props {
  poll: Poll
  guestId: string
  onVoted: () => void
}

export default function PollVote({ poll, guestId, onVoted }: Props) {
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function vote() {
    if (!selected) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/polls/${poll.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guest_id: guestId, option_id: selected }),
      })
      if (res.ok || res.status === 409) {
        setDone(true)
        setTimeout(onVoted, 1200)
      } else {
        setError('Error al registrar el voto. Intenta de nuevo.')
      }
    } catch {
      setError('Sin conexión. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="poll-overlay">
      <div className="poll-card">
        {done ? (
          <div className="text-center py-4">
            <div className="text-3xl mb-2">✅</div>
            <p className="font-semibold">¡Voto registrado!</p>
          </div>
        ) : (
          <>
            <p className="font-semibold text-base mb-4 leading-snug">{poll.question}</p>
            <div className="flex flex-col gap-2">
              {(poll.options as { id: string; text: string }[]).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSelected(opt.id)}
                  className="option-btn"
                  data-selected={selected === opt.id}
                >
                  {opt.text}
                </button>
              ))}
            </div>
            {error && (
              <p className="text-xs mt-2" style={{ color: '#f87171' }}>{error}</p>
            )}
            <button
              onClick={vote}
              disabled={!selected || loading}
              className="vote-btn mt-4"
            >
              {loading ? 'Votando…' : 'Votar'}
            </button>
          </>
        )}
      </div>

      <style jsx>{`
        .poll-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding: 16px;
          background: rgba(9,9,16,0.7);
          backdrop-filter: blur(4px);
          z-index: 50;
        }
        .poll-card {
          width: 100%;
          max-width: 400px;
          background: #13131f;
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 20px;
          margin-bottom: 70px;
        }
        .option-btn {
          width: 100%;
          padding: 12px 16px;
          border-radius: 12px;
          text-align: left;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.15s;
          background: rgba(255,255,255,0.05);
          border: 1px solid var(--border);
          color: var(--text);
        }
        .option-btn[data-selected="true"] {
          background: rgba(124,58,237,0.2);
          border-color: var(--purple);
          color: #fff;
        }
        .option-btn:hover { background: rgba(255,255,255,0.08); }
        .vote-btn {
          width: 100%;
          padding: 12px;
          border-radius: 12px;
          font-weight: 600;
          font-size: 14px;
          background: var(--purple);
          color: #fff;
          border: none;
          cursor: pointer;
          transition: opacity 0.15s;
        }
        .vote-btn:disabled { opacity: 0.4; cursor: not-allowed; }
      `}</style>
    </div>
  )
}
