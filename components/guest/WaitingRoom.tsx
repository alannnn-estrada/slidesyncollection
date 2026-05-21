'use client'

import { useState } from 'react'
import type { Session } from '@/lib/supabase/types'
import QRDisplay from '@/components/host/QRDisplay'
import EndlessRunner from '@/components/game/EndlessRunner'
import CatCatcher from '@/components/game/CatCatcher'
import CatJump from '@/components/game/CatJump'

type GameId = 'runner' | 'catcher' | 'jump'

const GAMES = [
  { id: 'runner'  as GameId, emoji: '🏃', label: 'Runner',  desc: 'Esquiva obstáculos en 3 carriles' },
  { id: 'catcher' as GameId, emoji: '🐟', label: 'Pesca',   desc: 'Atrapa items que caen del cielo'  },
  { id: 'jump'    as GameId, emoji: '⬆',  label: 'Salto',   desc: 'Sube lo más alto posible'         },
]

interface Props {
  session: Session
  guestCount: number
  onPlayGame: () => void
  showGame: boolean
}

export default function WaitingRoom({ session, onPlayGame, showGame }: Props) {
  const [activeGame, setActiveGame] = useState<GameId | null>(null)

  return (
    <div className="wr-root">
      <div className="wr-glow" />

      <div className="wr-content page-enter">
        <div className="wr-session-info">
          <h1 className="wr-title">{session.title}</h1>
          <div className="wr-status">
            <span className="wr-dot" />
            <span>El host iniciará en breve…</span>
          </div>
        </div>

        <div className="wr-qr-card">
          <p className="wr-qr-label">Comparte con tus compañeros</p>
          <QRDisplay code={session.code} />
          <div className="wr-code-display">
            <span className="wr-code-label">Código de acceso</span>
            <span className="wr-code">{session.code}</span>
          </div>
        </div>

        {!showGame ? (
          <button onClick={onPlayGame} className="btn btn-primary btn-lg wr-game-btn">
            🎮 Jugar mientras esperas
          </button>
        ) : (
          <div className="wr-game-card">
            <div className="wr-game-header">
              <span className="wr-game-title">
                {activeGame
                  ? GAMES.find(g => g.id === activeGame)!.emoji + ' ' + GAMES.find(g => g.id === activeGame)!.label
                  : '🎮 Elige un juego'}
              </span>
              {activeGame && (
                <button
                  onClick={() => setActiveGame(null)}
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '3px 8px', fontSize: 11 }}
                >
                  ← Cambiar
                </button>
              )}
            </div>

            {activeGame === null ? (
              <div className="wr-game-picker">
                {GAMES.map(g => (
                  <button
                    key={g.id}
                    className="wr-pick-card"
                    onClick={() => setActiveGame(g.id)}
                  >
                    <span className="wr-pick-emoji">{g.emoji}</span>
                    <div className="wr-pick-info">
                      <span className="wr-pick-name">{g.label}</span>
                      <span className="wr-pick-desc">{g.desc}</span>
                    </div>
                    <span className="wr-pick-arrow">▶</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                {activeGame === 'runner'  && <EndlessRunner />}
                {activeGame === 'catcher' && <CatCatcher />}
                {activeGame === 'jump'    && <CatJump />}
              </>
            )}
          </div>
        )}
      </div>

      <style jsx>{`
        .wr-root {
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          position: relative;
          overflow: hidden;
          background: var(--bg);
        }
        .wr-glow {
          position: absolute;
          top: -150px;
          left: 50%;
          transform: translateX(-50%);
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%);
          pointer-events: none;
        }
        .wr-content {
          width: 100%;
          max-width: 420px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
          position: relative;
          z-index: 1;
        }
        .wr-session-info { text-align: center; }
        .wr-title { font-size: 22px; font-weight: 700; margin-bottom: 10px; }
        .wr-status {
          display: flex;
          align-items: center;
          gap: 8px;
          justify-content: center;
          font-size: 13px;
          color: var(--text-2);
        }
        .wr-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--amber);
          animation: pulse 1.5s ease-in-out infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        .wr-qr-card {
          background: rgba(13,13,26,0.9);
          border: 1px solid var(--border-2);
          border-radius: 20px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          width: 100%;
          box-shadow: 0 16px 48px rgba(0,0,0,0.4);
        }
        .wr-qr-label { font-size: 13px; font-weight: 600; color: var(--text-2); }
        .wr-code-display {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }
        .wr-code-label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
        .wr-code {
          font-size: 28px;
          font-weight: 900;
          font-family: monospace;
          letter-spacing: 0.15em;
          background: linear-gradient(135deg, var(--purple-light), var(--cyan));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .wr-game-btn { width: 100%; }
        .wr-game-card {
          background: rgba(10,10,20,0.95);
          border: 1px solid var(--border-2);
          border-radius: 16px;
          overflow: hidden;
          width: 100%;
        }
        .wr-game-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          border-bottom: 1px solid var(--border);
        }
        .wr-game-title { font-size: 13px; font-weight: 600; }
        .wr-game-picker {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 12px;
        }
        .wr-pick-card {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 10px;
          border: 1px solid rgba(124,58,237,0.25);
          background: rgba(124,58,237,0.07);
          cursor: pointer;
          text-align: left;
          transition: background 0.15s, border-color 0.15s, transform 0.1s;
          color: var(--text);
          width: 100%;
        }
        .wr-pick-card:hover {
          background: rgba(124,58,237,0.16);
          border-color: rgba(124,58,237,0.5);
          transform: translateX(2px);
        }
        .wr-pick-emoji { font-size: 24px; line-height: 1; flex-shrink: 0; }
        .wr-pick-info { display: flex; flex-direction: column; gap: 2px; flex: 1; }
        .wr-pick-name { font-size: 13px; font-weight: 700; color: #e2e8f0; }
        .wr-pick-desc { font-size: 11px; color: var(--text-2); }
        .wr-pick-arrow { font-size: 11px; color: rgba(168,85,247,0.6); flex-shrink: 0; }
      `}</style>
    </div>
  )
}
