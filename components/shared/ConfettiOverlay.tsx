'use client'

import { useEffect, useRef, useCallback } from 'react'

interface Piece {
  x: number; y: number
  vx: number; vy: number
  rot: number; drot: number
  color: string; shape: 'rect' | 'circle'
  w: number; h: number
  sway: number
}

const COLORS = ['#a855f7', '#22d3ee', '#f59e0b', '#f9a8d4', '#4ade80', '#fb923c', '#60a5fa', '#e879f9']

const DURATION = 5800   // ms total
const FADE_START = 4200 // ms before fade begins

interface Props {
  active: boolean
  onDone?: () => void
}

export default function ConfettiOverlay({ active, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const piecesRef = useRef<Piece[]>([])
  const rafRef    = useRef<number>(0)
  const startRef  = useRef<number>(0)
  const doneRef   = useRef(false)

  const spawn = useCallback(() => {
    doneRef.current = false
    const W = window.innerWidth
    const pieces: Piece[] = []
    for (let i = 0; i < 150; i++) {
      pieces.push({
        x: Math.random() * W,
        y: -20 - Math.random() * 300,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 2.5 + Math.random() * 3.5,
        rot: Math.random() * Math.PI * 2,
        drot: (Math.random() - 0.5) * 0.12,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() < 0.65 ? 'rect' : 'circle',
        w: 6 + Math.random() * 8,
        h: 4 + Math.random() * 7,
        sway: Math.random() * Math.PI * 2,
      })
    }
    piecesRef.current = pieces
    startRef.current = performance.now()
  }, [])

  useEffect(() => {
    if (!active) {
      cancelAnimationFrame(rafRef.current)
      piecesRef.current = []
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    function resize() {
      if (!canvas) return
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)
    spawn()

    function loop(now: number) {
      if (!canvas) return
      const elapsed = now - startRef.current
      const W = canvas.width, H = canvas.height
      ctx.clearRect(0, 0, W, H)

      const fade = elapsed < FADE_START ? 1 : Math.max(0, 1 - (elapsed - FADE_START) / (DURATION - FADE_START))

      for (const p of piecesRef.current) {
        p.x  += p.vx + Math.sin(elapsed * 0.0018 + p.sway) * 0.7
        p.y  += p.vy
        p.rot += p.drot
        p.vy  = Math.min(p.vy + 0.035, 7)
        // loop piece back to top so density stays constant
        if (p.y > H + 20) {
          p.y = -20
          p.x = Math.random() * W
        }

        ctx.save()
        ctx.globalAlpha = fade
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        if (p.shape === 'rect') {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        } else {
          ctx.beginPath()
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      if (elapsed >= DURATION) {
        cancelAnimationFrame(rafRef.current)
        piecesRef.current = []
        if (!doneRef.current) { doneRef.current = true; onDone?.() }
        return
      }
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(rafRef.current)
      window.removeEventListener('resize', resize)
    }
  }, [active, onDone, spawn])

  if (!active) return null

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        pointerEvents: 'none',
        width: '100%', height: '100%',
      }}
    />
  )
}
