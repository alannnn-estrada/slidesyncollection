'use client'

import { useEffect, useRef } from 'react'

const CW = 180, CH = 200

export default function CatGraduate() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef   = useRef<number>(0)
  const frame    = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    function draw() {
      frame.current++
      const f = frame.current
      ctx.clearRect(0, 0, CW, CH)

      const px  = CW / 2         // 90
      const groundY = 172
      const bodyY   = groundY - 18  // 154
      const headCY  = bodyY - 22    // 132... let me adjust
      const headR   = 26

      // ── Shadow ─────────────────────────────────────────────────────────────
      ctx.fillStyle = 'rgba(0,0,0,0.25)'
      ctx.beginPath()
      ctx.ellipse(px, groundY + 4, 26, 6, 0, 0, Math.PI * 2)
      ctx.fill()

      // ── Tail (behind body) ──────────────────────────────────────────────────
      const tailWag = Math.sin(f * 0.07) * 10
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 5; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px + 18, bodyY + 4)
      ctx.quadraticCurveTo(px + 38, bodyY - 8 + tailWag, px + 34, bodyY - 22 + tailWag)
      ctx.stroke()
      ctx.lineCap = 'butt'

      // ── Body ────────────────────────────────────────────────────────────────
      ctx.shadowColor = '#7c3aed'; ctx.shadowBlur = 18
      ctx.fillStyle = '#7c3aed';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void })
        .roundRect(px - 20, bodyY, 40, 20, 7)
      ctx.fill()

      // ── Head ────────────────────────────────────────────────────────────────
      ctx.beginPath()
      ctx.arc(px, bodyY - 4, headR, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0

      // ── Ears ────────────────────────────────────────────────────────────────
      ctx.fillStyle = '#6d28d9'
      ctx.beginPath(); ctx.moveTo(px-16, bodyY-22); ctx.lineTo(px-25, bodyY-42); ctx.lineTo(px-6, bodyY-34); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(px+16, bodyY-22); ctx.lineTo(px+25, bodyY-42); ctx.lineTo(px+6, bodyY-34); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath(); ctx.moveTo(px-14, bodyY-24); ctx.lineTo(px-22, bodyY-38); ctx.lineTo(px-8, bodyY-32); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(px+14, bodyY-24); ctx.lineTo(px+22, bodyY-38); ctx.lineTo(px+8, bodyY-32); ctx.closePath(); ctx.fill()

      // ── Happy closed eyes (^_^) ─────────────────────────────────────────────
      ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(px-12, bodyY-10); ctx.quadraticCurveTo(px-8, bodyY-17, px-4, bodyY-10); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(px+4,  bodyY-10); ctx.quadraticCurveTo(px+8,  bodyY-17, px+12, bodyY-10); ctx.stroke()
      ctx.lineCap = 'butt'

      // ── Nose ────────────────────────────────────────────────────────────────
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath()
      ctx.moveTo(px, bodyY - 4)
      ctx.lineTo(px - 3, bodyY + 0)
      ctx.lineTo(px + 3, bodyY + 0)
      ctx.closePath(); ctx.fill()

      // ── Whiskers ────────────────────────────────────────────────────────────
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.8
      for (const [x1,y1,x2,y2] of [
        [px-4, bodyY-3, px-18, bodyY-5], [px-4, bodyY-1, px-18, bodyY-1], [px-4, bodyY+1, px-18, bodyY+3],
        [px+4, bodyY-3, px+18, bodyY-5], [px+4, bodyY-1, px+18, bodyY-1], [px+4, bodyY+1, px+18, bodyY+3],
      ] as number[][]) {
        ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke()
      }

      // ── Diploma in right arm ─────────────────────────────────────────────────
      // Arm extending right
      ctx.fillStyle = '#6d28d9';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(px + 18, bodyY + 2, 18, 7, 3)
      ctx.fill()
      // Diploma scroll
      ctx.fillStyle = '#fef3c7'
      ;(ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(px + 34, bodyY - 8, 22, 18, 3)
      ctx.fill()
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.5
      ctx.strokeRect(px + 35, bodyY - 7, 20, 16)
      ctx.fillStyle = '#7c3aed'
      ctx.fillRect(px + 43, bodyY - 8, 4, 3)
      ctx.fillRect(px + 43, bodyY + 6, 4, 3)
      // Small text lines on diploma
      ctx.strokeStyle = 'rgba(124,58,237,0.4)'; ctx.lineWidth = 1
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.moveTo(px + 37, bodyY - 3 + i * 4)
        ctx.lineTo(px + 51, bodyY - 3 + i * 4)
        ctx.stroke()
      }

      // ── Graduation cap ──────────────────────────────────────────────────────
      const capSway = Math.sin(f * 0.04) * 0.03
      const headTopY = bodyY - 4 - headR  // ~106

      ctx.save()
      ctx.translate(px, headTopY + 2)
      ctx.rotate(capSway)

      // Crown (top box)
      ctx.fillStyle = '#111122';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(-13, -26, 26, 22, 3)
      ctx.fill()

      // Brim (flat wide board)
      ctx.fillStyle = '#0d0d20'
      ctx.fillRect(-32, -6, 64, 9)

      // Cap edge highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1
      ctx.strokeRect(-32, -6, 64, 9)

      // Button on top
      ctx.fillStyle = '#a855f7'
      ctx.beginPath(); ctx.arc(0, -26, 3.5, 0, Math.PI * 2); ctx.fill()

      ctx.restore()

      // Tassel (hangs from right corner of brim)
      const tassleSwing = Math.sin(f * 0.07 + 1) * 9
      const tassleBaseX = px + 28, tassleBaseY = headTopY - 4
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(tassleBaseX, tassleBaseY)
      ctx.lineTo(tassleBaseX + tassleSwing * 0.4, tassleBaseY + 14 + tassleSwing * 0.3)
      ctx.stroke()
      // Tassel strings
      ctx.lineWidth = 1
      for (let i = 0; i < 5; i++) {
        const ex = tassleBaseX + tassleSwing * 0.4 + (i - 2) * 2.5
        const ey = tassleBaseY + 14 + tassleSwing * 0.3
        ctx.beginPath()
        ctx.moveTo(ex, ey)
        ctx.lineTo(ex + (i - 2), ey + 10)
        ctx.stroke()
      }
      // Tassel ball
      ctx.fillStyle = '#f59e0b'
      ctx.beginPath()
      ctx.arc(tassleBaseX + tassleSwing * 0.4, tassleBaseY + 14 + tassleSwing * 0.3, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineCap = 'butt'

      rafRef.current = requestAnimationFrame(draw)
    }

    rafRef.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  return (
    <canvas
      ref={canvasRef}
      width={CW}
      height={CH}
      style={{ display: 'block', width: CW, height: CH }}
      aria-label="Gato graduado"
    />
  )
}
