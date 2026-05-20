'use client'

import { useEffect, useRef, useCallback } from 'react'
import { gsap } from 'gsap'
const MAX_CONCURRENT = 20

export default function ReactionOverlay({ sessionId }: { sessionId: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const activeCountRef = useRef(0)

  const spawnEmoji = useCallback((emoji: string) => {
    if (activeCountRef.current >= MAX_CONCURRENT) return
    const container = containerRef.current
    if (!container) return

    activeCountRef.current++
    const el = document.createElement('div')
    el.textContent = emoji
    el.style.cssText = `
      position: absolute;
      bottom: 80px;
      left: ${10 + Math.random() * 80}%;
      font-size: ${24 + Math.random() * 16}px;
      pointer-events: none;
      user-select: none;
      will-change: transform, opacity;
    `
    container.appendChild(el)

    gsap.to(el, {
      y: -(120 + Math.random() * 100),
      x: (Math.random() - 0.5) * 60,
      opacity: 0,
      duration: 1.4 + Math.random() * 0.6,
      ease: 'power1.out',
      onComplete: () => {
        el.remove()
        activeCountRef.current--
      },
    })
  }, [])

  // Expose spawnEmoji via window event for decoupled usage
  useEffect(() => {
    const handler = (e: Event) => {
      const { emoji, targetSession } = (e as CustomEvent).detail
      if (targetSession === sessionId) spawnEmoji(emoji)
    }
    window.addEventListener('reaction', handler)
    return () => window.removeEventListener('reaction', handler)
  }, [sessionId, spawnEmoji])

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 9999,
        overflow: 'hidden',
      }}
    />
  )
}

export function fireReaction(emoji: string, sessionId: string) {
  window.dispatchEvent(new CustomEvent('reaction', { detail: { emoji, targetSession: sessionId } }))
}
