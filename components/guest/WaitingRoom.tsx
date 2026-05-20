'use client'

import type { Session } from '@/lib/supabase/types'
import QRDisplay from '@/components/host/QRDisplay'
import EndlessRunner from '@/components/game/EndlessRunner'

interface Props {
  session: Session
  guestCount: number
  onPlayGame: () => void
  showGame: boolean
}

export default function WaitingRoom({ session, onPlayGame, showGame }: Props) {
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
              <span className="wr-game-title">🎮 Runner 3D</span>
              <span style={{ fontSize: 11, color: 'var(--text-2)' }}>← → mover · ↑ saltar</span>
            </div>
            <EndlessRunner />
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
      `}</style>
    </div>
  )
}
