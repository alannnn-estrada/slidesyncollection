'use client'

import { useEffect, useRef, useState } from 'react'

// ── Constants ────────────────────────────────────────────────────────────────
const W = 360, H = 240
const CAT_W = 28, CAT_H = 34
const GRAVITY   = 0.35
const JUMP_V    = -10.8          // negative = upward
const MOVE_V    = 3.5
const PLAT_H    = 10
const PLAT_GAP  = 44             // avg vertical gap between platforms
const SPRING_V  = -16            // super-jump for spring platforms

type PlatType = 'normal' | 'moving' | 'fragile' | 'spring'

interface Platform {
  worldX: number; worldY: number; w: number; type: PlatType
  dx: number              // moving platform velocity
  broken: boolean; breakTimer: number   // fragile state
}
interface Particle { x: number; y: number; vx: number; vy: number; a: number; c: string }
interface State {
  running: boolean; dead: boolean; score: number; maxScore: number; frame: number
  catWorldX: number; catWorldY: number; catVX: number; catVY: number; facingRight: boolean
  cameraTop: number       // world Y of top edge of screen
  lowestCameraTop: number // ratchet — camera never scrolls back down
  platforms: Platform[]; particles: Particle[]
  bgStars: { x: number; y: number; r: number }[]
  nextPlatY: number       // next world Y to place a platform above
}

// ── Platform helpers ─────────────────────────────────────────────────────────
function makePlatform(worldY: number, score: number): Platform {
  const w    = 52 + Math.random() * 44
  const worldX = 10 + Math.random() * (W - w - 20)
  let type: PlatType = 'normal'
  if (score > 150) {
    const r = Math.random()
    if (r < 0.20) type = 'moving'
    else if (r < 0.28 && score > 350) type = 'fragile'
    else if (r < 0.30) type = 'spring'
  }
  return {
    worldX, worldY, w, type,
    dx: type === 'moving' ? (Math.random() < 0.5 ? 1.4 : -1.4) : 0,
    broken: false, breakTimer: 0,
  }
}

function generatePlatforms(fromY: number, count: number, score: number): Platform[] {
  const plats: Platform[] = []
  let y = fromY
  for (let i = 0; i < count; i++) {
    plats.push(makePlatform(y, score))
    y -= PLAT_GAP + Math.random() * 22
  }
  return plats
}

function initState(): State {
  const initialCatY = H - 60
  // First platform directly under cat
  const firstPlat: Platform = { worldX: W / 2 - 40, worldY: initialCatY + CAT_H / 2 + 2, w: 80, type: 'normal', dx: 0, broken: false, breakTimer: 0 }
  const morePlats = generatePlatforms(initialCatY - 30, 14, 0)
  return {
    running: false, dead: false, score: 0, maxScore: 0, frame: 0,
    catWorldX: W / 2 - CAT_W / 2, catWorldY: initialCatY,
    catVX: 0, catVY: JUMP_V, facingRight: true,
    cameraTop: 0, lowestCameraTop: 0,
    platforms: [firstPlat, ...morePlats], particles: [],
    bgStars: Array.from({ length: 30 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + 0.3 })),
    nextPlatY: morePlats.at(-1)!.worldY - PLAT_GAP,
  }
}

// ── Component ────────────────────────────────────────────────────────────────
export default function CatJump() {
  const canvasRef  = useRef<HTMLCanvasElement>(null)
  const stateRef   = useRef<State>(initState())
  const rafRef     = useRef<number>(0)
  const keysRef    = useRef({ left: false, right: false })
  const touchSide  = useRef<'left' | 'right' | null>(null)
  const [score, setScore]     = useState(0)
  const [dead, setDead]       = useState(false)
  const [started, setStarted] = useState(false)

  function restart() {
    stateRef.current = initState()
    setDead(false); setScore(0); setStarted(false)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    function spawnParticles(x: number, y: number, color: string) {
      const s = stateRef.current
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8
        const spd   = 2 + Math.random() * 3
        s.particles.push({ x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd - 1.5, a: 1, c: color })
      }
    }

    // ── Draw helpers ─────────────────────────────────────────────────────────
    function worldToScreen(worldY: number): number { return worldY - stateRef.current.cameraTop }

    function drawBg(s: State) {
      // Sky gradient cycles slightly with score (gets darker/more neon as you go higher)
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#030312'); sky.addColorStop(1, '#09092a')
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H)

      // Stars (parallax: move at 30% of camera speed)
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      const parallaxOff = s.cameraTop * 0.3
      for (const st of s.bgStars) {
        const sy = ((st.y - parallaxOff) % H + H) % H
        ctx.beginPath(); ctx.arc(st.x, sy, st.r, 0, Math.PI * 2); ctx.fill()
      }
    }

    function drawPlatform(p: Platform) {
      if (p.broken && p.breakTimer <= 0) return
      const sx = p.worldX, sy = worldToScreen(p.worldY)
      if (sy < -20 || sy > H + 20) return  // off screen

      const alpha = p.broken ? Math.min(1, p.breakTimer / 8) : 1
      ctx.globalAlpha = alpha

      let fill = '#3b3b6e', glow = '#7c3aed'
      if (p.type === 'moving')  { fill = '#164e63'; glow = '#06b6d4' }
      if (p.type === 'fragile') { fill = p.broken ? '#7f1d1d' : '#7c2d12'; glow = '#ef4444' }
      if (p.type === 'spring')  { fill = '#14532d'; glow = '#22c55e' }

      ctx.shadowColor = glow; ctx.shadowBlur = 8
      ctx.fillStyle = fill;
      (ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(sx, sy, p.w, PLAT_H, 4)
      ctx.fill()
      ctx.shadowBlur = 0

      // Spring indicator
      if (p.type === 'spring' && !p.broken) {
        ctx.fillStyle = '#86efac'
        ctx.fillRect(sx + p.w / 2 - 4, sy - 6, 8, 6)
        ctx.fillRect(sx + p.w / 2 - 6, sy - 10, 12, 5)
      }
      // Top highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)'
      ;(ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(sx + 2, sy + 1, p.w - 4, 3, 2)
      ctx.fill()

      ctx.globalAlpha = 1
    }

    function drawCat(s: State) {
      const sx  = s.catWorldX
      const sy  = worldToScreen(s.catWorldY)
      const px  = sx + CAT_W / 2
      const headCY = sy + 10
      const headR  = 11

      ctx.save()
      if (!s.facingRight) { ctx.scale(-1, 1); ctx.translate(-(px * 2), 0) }

      ctx.shadowColor = '#7c3aed'; ctx.shadowBlur = 10
      ctx.fillStyle = '#7c3aed';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(px - 12, sy + 18, 24, 14, 4)
      ctx.fill()
      ctx.beginPath(); ctx.arc(px, headCY, headR, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0

      ctx.fillStyle = '#6d28d9'
      ctx.beginPath(); ctx.moveTo(px-8, headCY-7); ctx.lineTo(px-13, headCY-18); ctx.lineTo(px-3, headCY-13); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(px+8, headCY-7); ctx.lineTo(px+13, headCY-18); ctx.lineTo(px+3, headCY-13); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath(); ctx.moveTo(px-7, headCY-8); ctx.lineTo(px-11, headCY-15); ctx.lineTo(px-4, headCY-12); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(px+7, headCY-8); ctx.lineTo(px+11, headCY-15); ctx.lineTo(px+4, headCY-12); ctx.closePath(); ctx.fill()

      ctx.fillStyle = '#e2e8f0'
      ctx.beginPath(); ctx.arc(px-3.5, headCY-1, 2.8, 0, Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(px+3.5, headCY-1, 2.8, 0, Math.PI*2); ctx.fill()
      ctx.fillStyle = '#1e1b4b'
      ctx.beginPath(); ctx.arc(px-3.5, headCY-1, 1.7, 0, Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(px+3.5, headCY-1, 1.7, 0, Math.PI*2); ctx.fill()
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath(); ctx.moveTo(px, headCY+4); ctx.lineTo(px-2, headCY+7); ctx.lineTo(px+2, headCY+7); ctx.closePath(); ctx.fill()

      // Whiskers (short)
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 0.7
      for (const [x1,y1,x2,y2] of [
        [px-2,headCY+5,px-10,headCY+3.5],[px-2,headCY+7,px-10,headCY+7],
        [px+2,headCY+5,px+10,headCY+3.5],[px+2,headCY+7,px+10,headCY+7],
      ] as number[][]) { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke() }

      // Tail
      const tailAnim = s.catVY < 0 ? -5 : Math.sin(s.frame * 0.15) * 4
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px + 12, sy + 24)
      ctx.quadraticCurveTo(px + 22, sy + 16 + tailAnim, px + 18, sy + 8 + tailAnim)
      ctx.stroke()
      ctx.lineCap = 'butt'

      // Legs — animated during run, spread when jumping
      const legAnim = s.catVY !== 0 ? 6 : Math.sin(s.frame * 0.3) * 4
      ctx.fillStyle = '#5b21b6'
      ;(ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(px - 10, sy + 29 - legAnim, 7, 3, 2); ctx.fill()
      ;(ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(px + 4,  sy + 29 + legAnim, 7, 3, 2); ctx.fill()

      ctx.restore()
    }

    function drawHUD(s: State) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 13px monospace'; ctx.textAlign = 'left'
      ctx.fillText(`${s.score}m`, 12, 22)
      if (!s.running && !s.dead) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'
        ctx.fillText('🐱  ← → mover  ↑ rebota solo', W / 2, H / 2 + 10)
      }
      ctx.textAlign = 'left'
    }

    function drawParticles(s: State) {
      for (const p of s.particles) {
        ctx.globalAlpha = p.a; ctx.fillStyle = p.c
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    // ── Update ───────────────────────────────────────────────────────────────
    function update() {
      const s = stateRef.current
      if (!s.running || s.dead) return
      s.frame++

      // Cat horizontal movement
      let vx = s.catVX
      if (keysRef.current.left  || touchSide.current === 'left')  vx = -MOVE_V
      if (keysRef.current.right || touchSide.current === 'right') vx =  MOVE_V
      if (!keysRef.current.left && !keysRef.current.right && touchSide.current === null) vx *= 0.75
      if (vx > 0.1) s.facingRight = true
      if (vx < -0.1) s.facingRight = false
      s.catVX = vx

      // Gravity
      s.catVY += GRAVITY

      // Apply movement
      s.catWorldX += s.catVX
      s.catWorldY += s.catVY

      // Horizontal wrap
      if (s.catWorldX + CAT_W < 0)  s.catWorldX = W
      if (s.catWorldX > W)           s.catWorldX = -CAT_W

      // Update moving platforms
      for (const p of s.platforms) {
        if (p.type === 'moving') {
          p.worldX += p.dx
          if (p.worldX < 5 || p.worldX + p.w > W - 5) p.dx *= -1
        }
        if (p.broken && p.breakTimer > 0) p.breakTimer--
      }

      // Platform collision — only when falling down (VY > 0)
      if (s.catVY > 0) {
        const catBottom  = s.catWorldY + CAT_H / 2
        const catLeft    = s.catWorldX
        const catRight   = s.catWorldX + CAT_W
        for (const p of s.platforms) {
          if (p.broken && p.breakTimer <= 0) continue
          const prevBottom = catBottom - s.catVY
          if (
            prevBottom <= p.worldY + PLAT_H &&
            catBottom  >= p.worldY &&
            catRight   > p.worldX + 4 &&
            catLeft    < p.worldX + p.w - 4
          ) {
            if (p.type === 'fragile' && !p.broken) {
              p.broken = true; p.breakTimer = 14
              spawnParticles(p.worldX + p.w / 2, worldToScreen(p.worldY), '#ef4444')
            }
            const vForce = p.type === 'spring' ? SPRING_V : JUMP_V
            s.catVY = vForce
            s.catWorldY = p.worldY - CAT_H / 2
            spawnParticles(p.worldX + p.w / 2, worldToScreen(p.worldY), p.type === 'spring' ? '#86efac' : '#7c3aed')
          }
        }
      }

      // Camera: ratchet upward when cat in top 40%
      const targetCameraTop = s.catWorldY - H * 0.4
      if (targetCameraTop < s.lowestCameraTop) {
        s.lowestCameraTop = targetCameraTop
        s.cameraTop = targetCameraTop
      }

      // Score
      const height = Math.floor(-s.lowestCameraTop / 8)
      if (height > s.score) { s.score = height; setScore(height) }

      // Lazy platform generation
      while (s.nextPlatY > s.cameraTop - H) {
        s.platforms.push(makePlatform(s.nextPlatY, s.score))
        s.nextPlatY -= PLAT_GAP + Math.random() * 20
      }
      // Remove platforms far below screen
      s.platforms = s.platforms.filter(p => p.worldY - s.cameraTop < H + 80)

      // Dead: fell below screen
      if (s.catWorldY - s.cameraTop > H + 20) {
        s.dead = true; s.running = false; setDead(true)
      }

      // Particles
      s.particles = s.particles
        .map(p => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.15, a: p.a - 0.05 }))
        .filter(p => p.a > 0)
    }

    function loop() {
      const s = stateRef.current
      update()
      drawBg(s)
      for (const p of s.platforms) drawPlatform(p)
      drawCat(s)
      drawParticles(s)
      drawHUD(s)
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  // ── Input ────────────────────────────────────────────────────────────────
  useEffect(() => {
    function dn(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); keysRef.current.left  = true }
      if (e.key === 'ArrowRight') { e.preventDefault(); keysRef.current.right = true }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !stateRef.current.running && !stateRef.current.dead) {
        stateRef.current.running = true; setStarted(true)
      }
    }
    function up(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft')  keysRef.current.left  = false
      if (e.key === 'ArrowRight') keysRef.current.right = false
    }
    window.addEventListener('keydown', dn); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up) }
  }, [])

  function onTouchStart(e: React.TouchEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    touchSide.current = (e.touches[0].clientX - rect.left) / rect.width < 0.5 ? 'left' : 'right'
    if (!stateRef.current.running && !stateRef.current.dead) { stateRef.current.running = true; setStarted(true) }
  }
  function onTouchEnd() { touchSide.current = null }

  void started

  return (
    <div style={{ position: 'relative', touchAction: 'none', userSelect: 'none' }}>
      <canvas
        ref={canvasRef} width={W} height={H}
        style={{ width: '100%', display: 'block', cursor: 'pointer' }}
        onPointerDown={() => {
          if (dead) { restart(); return }
          if (!stateRef.current.running) { stateRef.current.running = true; setStarted(true) }
        }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      />
      {dead && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 8,
          background: 'rgba(3,3,18,0.84)', backdropFilter: 'blur(4px)',
        }}>
          <p style={{ fontSize: 26 }}>😿</p>
          <p style={{ fontWeight: 700, fontSize: 15 }}>¡Cayó el gatito!</p>
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>🏔 {score}m de altura</p>
          <button onClick={restart} className="btn btn-primary btn-sm" style={{ marginTop: 4 }}>
            Reintentar
          </button>
        </div>
      )}
    </div>
  )
}
