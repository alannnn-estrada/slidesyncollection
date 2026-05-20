'use client'

import { fireReaction } from '@/components/shared/ReactionOverlay'
import { useReactions } from '@/hooks/useReactions'
import { useCallback } from 'react'

const EMOJIS = ['🔥', '👏', '😮', '❤️', '😂', '🤯', '💡', '👀']
const EMOJIS_COMPACT = ['🔥', '👏', '😮', '❤️']

interface Props {
  sessionId: string
  guestId: string
  compact?: boolean
}

export default function ReactionBar({ sessionId, guestId: _guestId, compact = false }: Props) {
  const handleRemoteReaction = useCallback((emoji: string) => {
    fireReaction(emoji, sessionId)
  }, [sessionId])

  const { sendReaction } = useReactions(sessionId, handleRemoteReaction)

  function handleClick(emoji: string) {
    sendReaction(emoji)
    fireReaction(emoji, sessionId)
  }

  const list = compact ? EMOJIS_COMPACT : EMOJIS

  return (
    <div className={`reaction-bar ${compact ? 'compact' : ''}`}>
      {list.map((emoji) => (
        <button
          key={emoji}
          onClick={() => handleClick(emoji)}
          className="reaction-btn"
          title={emoji}
        >
          {emoji}
        </button>
      ))}

      <style jsx>{`
        .reaction-bar {
          display: flex;
          gap: 6px;
          flex-wrap: nowrap;
          align-items: center;
          padding: 6px 10px;
          background: rgba(255,255,255,0.04);
          border: 1px solid var(--border);
          border-radius: 999px;
          backdrop-filter: blur(12px);
        }
        .reaction-bar.compact { padding: 4px 8px; gap: 4px; }
        .reaction-btn {
          font-size: 20px;
          background: none;
          border: none;
          cursor: pointer;
          padding: 3px 5px;
          border-radius: 7px;
          transition: transform 0.1s, background 0.1s;
          line-height: 1;
          min-width: 32px;
          min-height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .compact .reaction-btn { font-size: 17px; min-width: 28px; min-height: 28px; }
        .reaction-btn:hover {
          background: rgba(255,255,255,0.08);
          transform: scale(1.25);
        }
        .reaction-btn:active { transform: scale(0.9); }
      `}</style>
    </div>
  )
}
