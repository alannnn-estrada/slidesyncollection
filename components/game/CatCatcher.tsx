'use client'

import { useEffect, useRef, useState } from 'react'

// ── Constants ────────────────────────────────────────────────────────────────
const W = 360, H = 240
const CAT_BASE_Y   = H - 26      // cat feet Y
const CAT_HALF_W   = 24          // half-width of catch zone
const CAT_SPEED    = 5.5
const INIT_SPEED   = 2.4

type ItemType = 'fish' | 'yarn' | 'milk' | 'bomb'
const ITEM_SCORES: Record<ItemType, number> = { fish: 10, yarn: 8, milk: 20, bomb: 0 }
const ITEM_COLORS: Record<ItemType, string> = {
  fish: '#38bdf8', yarn: '#a855f7', milk: '#f8fafc', bomb: '#1c1c2e',
}
const ITEM_EMOJIS: Record<ItemType, string> = {
  fish: '🐟', yarn: '🧶', milk: '🥛', bomb: '💣',
}

interface Item { x: number; y: number; vy: number; type: ItemType; r: number }
interface Particle { x: number; y: number; vx: number; vy: number; a: number; c: string }
interface State {
  running: boolean; dead: boolean; score: number; lives: number; combo: number
  frame: number; speed: number; catX: number; catVX: number
  items: Item[]; particles: Particle[]
  shakeFrames: number
  bgStars: { x: number; y: number; r: number }[]
}

function pickType(score: number): ItemType {
  const bombRate = Math.min(0.18, 0.04 + score / 2500)
  const r = Math.random()
  if (r < bombRate) return 'bomb'
  const t = (r - bombRate) / (1 - bombRate)
  if (t < 0.42) return 'fish'
  if (t < 0.72) return 'yarn'
  return 'milk'
}

function initState(): State {
  return {
    running: false, dead: false, score: 0, lives: 3, combo: 0,
    frame: 0, speed: INIT_SPEED, catX: W / 2, catVX: 0,
    items: [], particles: [],
    shakeFrames: 0,
    bgStars: Array.from({ length: 28 }, () => ({
      x: Math.random() * W, y: Math.random() * H * 0.5, r: Math.random() * 1.2 + 0.3,
    })),
  }
}

// ── Component ────────────────────────────────────────────────────────────────
export default function CatCatcher() {
  const canvasRef  = useRef<HTMLCanvasElement>(null)
  const stateRef   = useRef<State>(initState())
  const rafRef     = useRef<number>(0)
  const keysRef    = useRef({ left: false, right: false })
  const touchSide  = useRef<'left' | 'right' | null>(null)
  const [dead, setDead]     = useState(false)
  const [score, setScore]   = useState(0)
  const [started, setStarted] = useState(false)

  function restart() {
    stateRef.current = initState()
    setDead(false); setScore(0); setStarted(false)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    // ── Helpers ──────────────────────────────────────────────────────────────
    function spawnParticles(x: number, y: number, color: string, count = 10) {
      const s = stateRef.current
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6
        const spd   = 1.5 + Math.random() * 4
        s.particles.push({ x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd - 2, a: 1, c: color })
      }
    }

    // ── Draw functions ───────────────────────────────────────────────────────
    function drawBg(s: State) {
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#050510'); sky.addColorStop(1, '#0d0d24')
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = 'rgba(255,255,255,0.65)'
      for (const st of s.bgStars) { ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill() }
      // Ground stripe
      const gnd = ctx.createLinearGradient(0, H - 30, 0, H)
      gnd.addColorStop(0, 'rgba(124,58,237,0.12)'); gnd.addColorStop(1, 'rgba(124,58,237,0.05)')
      ctx.fillStyle = gnd; ctx.fillRect(0, H - 30, W, 30)
      ctx.strokeStyle = 'rgba(124,58,237,0.35)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(0, H - 30); ctx.lineTo(W, H - 30); ctx.stroke()
    }

    function drawCat(s: State) {
      const px = s.catX, py = CAT_BASE_Y
      const headCY = py - 20, headR = 14

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.25)'
      ctx.beginPath(); ctx.ellipse(px, py + 4, 20, 5, 0, 0, Math.PI * 2); ctx.fill()

      // Catch-zone glow
      const glowA = 0.12 + 0.06 * Math.sin(s.frame * 0.18)
      const glowGrad = ctx.createRadialGradient(px, headCY - headR - 10, 4, px, headCY - headR - 10, CAT_HALF_W + 8)
      glowGrad.addColorStop(0, `rgba(168,85,247,${glowA * 2})`)
      glowGrad.addColorStop(1, 'transparent')
      ctx.fillStyle = glowGrad
      ctx.beginPath()
      ctx.arc(px, headCY - headR - 10, CAT_HALF_W + 8, 0, Math.PI * 2)
      ctx.fill()

      ctx.shadowColor = '#7c3aed'; ctx.shadowBlur = 12

      // Body
      ctx.fillStyle = '#7c3aed';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(px - 13, py - 12, 26, 16, 5)
      ctx.fill()
      // Head
      ctx.beginPath(); ctx.arc(px, headCY, headR, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0

      // Ears
      ctx.fillStyle = '#6d28d9'
      ctx.beginPath(); ctx.moveTo(px-10, headCY-7); ctx.lineTo(px-16, headCY-20); ctx.lineTo(px-4, headCY-14); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(px+10, headCY-7); ctx.lineTo(px+16, headCY-20); ctx.lineTo(px+4,  headCY-14); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath(); ctx.moveTo(px-9,  headCY-8); ctx.lineTo(px-14, headCY-17); ctx.lineTo(px-5,  headCY-13); ctx.closePath(); ctx.fill()
      ctx.beginPath(); ctx.moveTo(px+9,  headCY-8); ctx.lineTo(px+14, headCY-17); ctx.lineTo(px+5,  headCY-13); ctx.closePath(); ctx.fill()

      // Eyes
      ctx.fillStyle = '#e2e8f0'
      ctx.beginPath(); ctx.arc(px-4.5, headCY-1, 3.2, 0, Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(px+4.5, headCY-1, 3.2, 0, Math.PI*2); ctx.fill()
      ctx.fillStyle = '#1e1b4b'
      ctx.beginPath(); ctx.arc(px-4,   headCY-1, 2,   0, Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(px+5,   headCY-1, 2,   0, Math.PI*2); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.beginPath(); ctx.arc(px-3.2, headCY-1.8, 0.8, 0, Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(px+5.8, headCY-1.8, 0.8, 0, Math.PI*2); ctx.fill()

      // Nose
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath(); ctx.moveTo(px, headCY+4); ctx.lineTo(px-2.5, headCY+7); ctx.lineTo(px+2.5, headCY+7); ctx.closePath(); ctx.fill()

      // Whiskers
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.7
      for (const [x1,y1,x2,y2] of [
        [px-3,headCY+5,px-12,headCY+3.5],[px-3,headCY+6.5,px-12,headCY+6.5],[px-3,headCY+8,px-12,headCY+9],
        [px+3,headCY+5,px+12,headCY+3.5],[px+3,headCY+6.5,px+12,headCY+6.5],[px+3,headCY+8,px+12,headCY+9],
      ] as number[][]) { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke() }

      // Raised arms (catching pose)
      ctx.strokeStyle = '#6d28d9'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'
      const armWave = Math.sin(s.frame * 0.12) * 2
      ctx.beginPath(); ctx.moveTo(px-13, py-4); ctx.lineTo(px-22, py-16+armWave); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(px+13, py-4); ctx.lineTo(px+22, py-16-armWave); ctx.stroke()

      // Tail
      const tw = Math.sin(s.frame * 0.1) * 7
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3; ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px+13, py-2)
      ctx.quadraticCurveTo(px+24, py-10+tw, px+20, py-20+tw)
      ctx.stroke()
      ctx.lineCap = 'butt'
    }

    function drawItem(item: Item) {
      const { x, y, r, type } = item
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.18)'
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.6, r * 0.22, 0, 0, Math.PI * 2); ctx.fill()
      // Glow
      ctx.shadowColor = type === 'bomb' ? '#ef4444' : ITEM_COLORS[type]
      ctx.shadowBlur = 10
      ctx.fillStyle = ITEM_COLORS[type]
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0
      // Emoji
      ctx.font = `${r * 1.3}px serif`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(ITEM_EMOJIS[type], x, y + 1)
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
    }

    function drawHUD(s: State) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 13px monospace'; ctx.textAlign = 'left'
      ctx.fillText(`${s.score}`, 12, 22)
      if (s.combo >= 2) {
        ctx.fillStyle = '#f59e0b'; ctx.font = '600 11px monospace'
        ctx.fillText(`×${Math.min(s.combo, 5)} combo!`, 12, 38)
      }
      ctx.font = '15px serif'; ctx.textAlign = 'right'
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = i < s.lives ? 1 : 0.2
        ctx.fillText('❤', W - 10 - i * 22, 23)
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left'
      if (!s.running && !s.dead) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '12px system-ui'; ctx.textAlign = 'center'
        ctx.fillText('🐱  Toca o ← → para mover', W / 2, H / 2 + 10)
        ctx.textAlign = 'left'
      }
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

      // Move cat
      if (keysRef.current.left  || touchSide.current === 'left')  s.catVX = -CAT_SPEED
      if (keysRef.current.right || touchSide.current === 'right') s.catVX =  CAT_SPEED
      if (!keysRef.current.left && !keysRef.current.right && touchSide.current === null) s.catVX *= 0.7
      s.catX = Math.max(20, Math.min(W - 20, s.catX + s.catVX))

      if (s.shakeFrames > 0) s.shakeFrames--

      // Spawn items
      const interval = Math.max(26, Math.round(80 / (1 + s.score / 180)))
      if (s.frame % interval === 0) {
        const type = pickType(s.score)
        const r    = type === 'bomb' ? 14 : type === 'milk' ? 13 : 11
        s.items.push({ x: r + Math.random() * (W - r * 2), y: -r, vy: s.speed + Math.random() * 1.2, type, r })
      }

      // Move items + collision
      const catchTopY = CAT_BASE_Y - 30
      for (const item of s.items) {
        item.y += item.vy
        if (item.y + item.r >= catchTopY && item.y - item.r <= CAT_BASE_Y + 8) {
          if (Math.abs(item.x - s.catX) < CAT_HALF_W + item.r - 4) {
            item.y = H + 200  // mark collected
            if (item.type === 'bomb') {
              s.lives--; s.combo = 0; s.shakeFrames = 16
              spawnParticles(item.x, catchTopY, '#ef4444', 14)
              setScore(s.score)
              if (s.lives <= 0) { s.dead = true; s.running = false; setDead(true); return }
            } else {
              s.combo++
              const mult   = Math.min(s.combo, 5)
              s.score     += ITEM_SCORES[item.type] * mult
              setScore(s.score)
              spawnParticles(item.x, item.y, ITEM_COLORS[item.type], 10)
            }
            continue  // skip miss-check so combo isn't reset on the same frame
          }
        }
        // Miss (passed ground without catch): reset combo for fish/yarn/milk
        if (item.y - item.r > H && item.type !== 'bomb') s.combo = 0
      }
      s.items = s.items.filter(it => it.y - it.r < H + 20 && it.y < H + 200)

      // Speed up
      s.speed = Math.min(6.5, INIT_SPEED + s.score * 0.003)

      // Particles
      s.particles = s.particles
        .map(p => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.12, a: p.a - 0.04 }))
        .filter(p => p.a > 0)
    }

    function loop() {
      const s = stateRef.current
      if (s.shakeFrames > 0) {
        const amt = s.shakeFrames * 0.45
        ctx.save()
        ctx.translate((Math.random() - 0.5) * amt, (Math.random() - 0.5) * amt)
      }
      update()
      drawBg(s)
      for (const item of s.items) drawItem(item)
      drawCat(s)
      drawParticles(s)
      drawHUD(s)
      if (s.shakeFrames > 0) ctx.restore()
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
  function onTouchEnd()  { touchSide.current = null }

  void started  // suppress lint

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
          background: 'rgba(5,5,16,0.82)', backdropFilter: 'blur(4px)',
        }}>
          <p style={{ fontSize: 26 }}>😿</p>
          <p style={{ fontWeight: 700, fontSize: 15 }}>¡Sin vidas!</p>
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>🐟 {score} pts</p>
          <button onClick={restart} className="btn btn-primary btn-sm" style={{ marginTop: 4 }}>
            Reintentar
          </button>
        </div>
      )}
    </div>
  )
}
