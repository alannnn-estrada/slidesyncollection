'use client'

import { useEffect, useRef, useState } from 'react'

// ── Constants ────────────────────────────────────────────────────────────────
const W = 360
const H = 240
const VP_X = W / 2         // vanishing point X
const VP_Y = 38            // vanishing point Y
const GROUND_Y = 210       // character ground Y
const LANE_X = [78, W / 2, W - 78]  // lane X at bottom
const LANE_X_FAR = [VP_X - 5, VP_X, VP_X + 5]  // lane X near vanish point
const CHAR_W = 28
const CHAR_H = 36
const GRAVITY = 0.55
const JUMP_V = -10.5
const LANE_SPEED = 8       // pixels per frame for lane change animation
const OBS_SPAWN_Z = 0.04   // start tiny, far away
const OBS_HIT_Z = 0.92     // collision check threshold
const COIN_R = 5

interface Obstacle { lane: number; z: number; type: 0 | 1 }  // 0=barrier 1=low
interface Coin { lane: number; z: number; collected: boolean }
interface Particle { x: number; y: number; vx: number; vy: number; a: number; c: string }
interface Building { x: number; w: number; h: number; wlit: boolean[] }

interface State {
  running: boolean; dead: boolean; score: number; coins: number; frame: number; speed: number
  lane: number; targetLane: number; laneX: number  // current screen X
  jumpY: number; jumpV: number; onGround: boolean
  obstacles: Obstacle[]; coinItems: Coin[]; particles: Particle[]
  bgStars: { x: number; y: number; r: number }[]
  bgBuildings: Building[]
}

function makeCityline(): Building[] {
  const specs = [
    { x: 8,      w: 18, h: 28 }, { x: 30,     w: 14, h: 18 }, { x: 50,     w: 24, h: 35 },
    { x: 80,     w: 12, h: 15 }, { x: 98,     w: 20, h: 25 }, { x: 124,    w: 10, h: 14 },
    { x: W - 26, w: 18, h: 28 }, { x: W - 48, w: 14, h: 18 }, { x: W - 74, w: 24, h: 35 },
    { x: W - 90, w: 12, h: 15 }, { x: W - 114, w: 20, h: 25 },
  ]
  return specs.map(s => {
    const cols = Math.max(1, Math.floor((s.w - 4) / 6))
    const rows = Math.max(1, Math.floor((s.h - 5) / 7))
    return { ...s, wlit: Array.from({ length: cols * rows }, () => Math.random() < 0.52) }
  })
}

function initState(): State {
  const stars = Array.from({ length: 30 }, () => ({
    x: Math.random() * W,
    y: Math.random() * VP_Y * 1.5,
    r: Math.random() * 1.2 + 0.3,
  }))
  return {
    running: false, dead: false, score: 0, coins: 0, frame: 0, speed: 2.8,
    lane: 1, targetLane: 1, laneX: LANE_X[1],
    jumpY: 0, jumpV: 0, onGround: true,
    obstacles: [], coinItems: [], particles: [], bgStars: stars,
    bgBuildings: makeCityline(),
  }
}

// Interpolate screen pos from z (0=far, 1=near)
function zToScreenX(lane: number, z: number) {
  return LANE_X_FAR[lane] + (LANE_X[lane] - LANE_X_FAR[lane]) * z
}
function zToScreenY(z: number) {
  return VP_Y + (GROUND_Y - VP_Y) * z
}
function zToScale(z: number) { return Math.max(0.04, z) }

// ── Component ────────────────────────────────────────────────────────────────
export default function EndlessRunner() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<State>(initState())
  const rafRef = useRef<number>(0)
  const [displayScore, setDisplayScore] = useState(0)
  const [displayCoins, setDisplayCoins] = useState(0)
  const [dead, setDead] = useState(false)
  const [started, setStarted] = useState(false)
  const touchRef = useRef<{ x: number; y: number } | null>(null)

  function jump() {
    const s = stateRef.current
    if (s.dead) return
    if (!s.running) { s.running = true; setStarted(true) }
    if (s.onGround) {
      s.jumpV = JUMP_V
      s.onGround = false
    }
  }

  function changeLane(dir: -1 | 1) {
    const s = stateRef.current
    if (!s.running || s.dead) return
    const next = Math.max(0, Math.min(2, s.targetLane + dir))
    s.targetLane = next
  }

  function spawnParticles(x: number, y: number, color: string) {
    const s = stateRef.current
    const colors = [color, '#a855f7', '#22d3ee', '#f59e0b']
    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.5
      const spd = 2 + Math.random() * 5
      s.particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 2,
        a: 1,
        c: colors[Math.floor(Math.random() * colors.length)],
      })
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const cvs: HTMLCanvasElement = canvas
    const ctx = cvs.getContext('2d')!

    function drawTrack() {
      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#050510')
      sky.addColorStop(0.5, '#09091c')
      sky.addColorStop(1, '#0d0d24')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, W, H)

      // Stars
      const s = stateRef.current
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      for (const star of s.bgStars) {
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // City skyline
      for (const b of s.bgBuildings) {
        const bx = b.x, by = VP_Y - b.h
        ctx.fillStyle = '#07071c'
        ctx.fillRect(bx, by, b.w, b.h)
        const cols = Math.max(1, Math.floor((b.w - 4) / 6))
        const rows = Math.max(1, Math.floor((b.h - 5) / 7))
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const wi = r * cols + c
            const flickerOff = wi % 5 === 0 && Math.floor(s.frame / 55) % 2 === 1
            if (b.wlit[wi] && !flickerOff) {
              ctx.fillStyle = 'rgba(255,215,80,0.55)'
              ctx.fillRect(bx + 3 + c * 6, by + 4 + r * 7, 3, 4)
            }
          }
        }
      }

      // Horizon glow
      ctx.save()
      ctx.globalAlpha = 0.18
      const hglow = ctx.createLinearGradient(0, VP_Y - 6, 0, VP_Y + 14)
      hglow.addColorStop(0, 'transparent')
      hglow.addColorStop(0.5, '#a855f7')
      hglow.addColorStop(1, 'transparent')
      ctx.fillStyle = hglow
      ctx.fillRect(0, VP_Y - 6, W, 20)
      ctx.restore()

      // Ground plane
      const gnd = ctx.createLinearGradient(0, VP_Y, 0, H)
      gnd.addColorStop(0, '#0e0e28')
      gnd.addColorStop(1, '#16163a')
      ctx.fillStyle = gnd
      ctx.beginPath()
      ctx.moveTo(0, H)
      ctx.lineTo(W, H)
      ctx.lineTo(W * 0.75, VP_Y)
      ctx.lineTo(W * 0.25, VP_Y)
      ctx.closePath()
      ctx.fill()

      // Lane dividers (perspective lines)
      ctx.strokeStyle = 'rgba(124,58,237,0.4)'
      ctx.lineWidth = 1
      for (let lane = 0; lane < 4; lane++) {
        const botX = lane === 0 ? 30 : lane === 1 ? LANE_X[0] + (LANE_X[1] - LANE_X[0]) / 2
          : lane === 2 ? LANE_X[1] + (LANE_X[2] - LANE_X[1]) / 2
          : W - 30
        ctx.beginPath()
        ctx.moveTo(VP_X, VP_Y)
        ctx.lineTo(botX, H)
        ctx.stroke()
      }

      // Dashed center lines (animated with z scroll)
      ctx.setLineDash([8, 12])
      ctx.strokeStyle = 'rgba(168,85,247,0.22)'
      for (let lane = 0; lane < 3; lane++) {
        ctx.beginPath()
        ctx.moveTo(LANE_X_FAR[lane], VP_Y)
        ctx.lineTo(LANE_X[lane], GROUND_Y + 20)
        ctx.stroke()
      }
      ctx.setLineDash([])
    }

    function drawSpeedLines(s: State) {
      const t = Math.min(1, (s.speed - 4.5) / 2)
      if (t <= 0) return
      ctx.save()
      ctx.globalAlpha = t * 0.5
      ctx.lineWidth = 1.5
      ctx.lineCap = 'round'
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2
        const phase = (s.frame * 6 + i * 28) % 120
        const r1 = 14 + phase * 0.55
        const r2 = r1 + 22
        const brightness = 0.6 + 0.4 * (i % 3 === 0 ? 1 : 0)
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(168,85,247,${brightness})`
          : `rgba(34,211,238,${brightness})`
        ctx.beginPath()
        ctx.moveTo(VP_X + Math.cos(angle) * r1, VP_Y + Math.sin(angle) * r1)
        ctx.lineTo(VP_X + Math.cos(angle) * r2, VP_Y + Math.sin(angle) * r2)
        ctx.stroke()
      }
      ctx.lineCap = 'butt'
      ctx.restore()
    }

    function drawObstacles(s: State) {
      for (const obs of s.obstacles) {
        const z = obs.z
        const sc = zToScale(z)
        const sx = zToScreenX(obs.lane, z)
        const sy = zToScreenY(z)
        const ow = 38 * sc
        const oh = obs.type === 0 ? 44 * sc : 22 * sc
        const ox = sx - ow / 2
        const oy = sy - oh

        // Shadow
        ctx.fillStyle = `rgba(0,0,0,${0.3 * sc})`
        ctx.beginPath()
        ctx.ellipse(sx, sy + 2, ow * 0.55, 6 * sc, 0, 0, Math.PI * 2)
        ctx.fill()

        // Body
        const obsGrad = ctx.createLinearGradient(ox, oy, ox + ow, oy + oh)
        if (obs.type === 0) {
          obsGrad.addColorStop(0, '#ef4444')
          obsGrad.addColorStop(1, '#991b1b')
        } else {
          obsGrad.addColorStop(0, '#f59e0b')
          obsGrad.addColorStop(1, '#92400e')
        }
        ctx.fillStyle = obsGrad
        ctx.shadowColor = obs.type === 0 ? '#ef4444' : '#f59e0b'
        ctx.shadowBlur = 8 * sc
        ;(ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(ox, oy, ow, oh, 4 * sc)
        ctx.fill()
        ctx.shadowBlur = 0

        // Highlight
        ctx.fillStyle = 'rgba(255,255,255,0.15)'
        ;(ctx as unknown as { roundRect: (...a: unknown[]) => void }).roundRect(ox + ow * 0.1, oy + oh * 0.08, ow * 0.3, oh * 0.2, 2)
        ctx.fill()
      }
    }

    function drawCoins(s: State) {
      for (const coin of s.coinItems) {
        if (coin.collected) continue
        const z = coin.z
        const sc = zToScale(z)
        const sx = zToScreenX(coin.lane, z)
        const sy = zToScreenY(z) - 20 * sc
        const r = COIN_R * sc
        const pulse = 0.8 + 0.2 * Math.sin(s.frame * 0.15 + coin.lane)

        ctx.save()
        ctx.shadowColor = '#f59e0b'
        ctx.shadowBlur = 12 * sc
        ctx.fillStyle = `rgba(245,158,11,${pulse})`
        ctx.beginPath()
        ctx.arc(sx, sy, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(255,255,200,0.6)'
        ctx.beginPath()
        ctx.arc(sx - r * 0.3, sy - r * 0.3, r * 0.35, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    function drawCharacter(s: State) {
      const px = s.laneX
      const py = GROUND_Y - s.jumpY - CHAR_H
      const pw = CHAR_W

      // Shadow — clamp to [0,1] so radius never goes negative
      const shadowScale = Math.max(0, 1 - s.jumpY / 80)
      if (shadowScale > 0) {
        ctx.fillStyle = `rgba(0,0,0,${0.28 * shadowScale})`
        ctx.beginPath()
        ctx.ellipse(px, GROUND_Y + 3, pw * 0.5 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2)
        ctx.fill()
      }

      // ── Cat character ────────────────────────────────────────────────────────
      const headCY = py + 13   // head circle center Y
      const headR  = 11        // head radius

      // Glow
      ctx.shadowColor = '#7c3aed'
      ctx.shadowBlur  = 12

      // Body
      ctx.fillStyle = '#7c3aed';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void })
        .roundRect(px - 12, py + 22, 24, 14, 5)
      ctx.fill()

      // Head circle
      ctx.beginPath()
      ctx.arc(px, headCY, headR, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0

      // Ears (two triangles)
      ctx.fillStyle = '#6d28d9'
      // left ear
      ctx.beginPath()
      ctx.moveTo(px - 9,  headCY - 6)
      ctx.lineTo(px - 14, headCY - 16)
      ctx.lineTo(px - 3,  headCY - 12)
      ctx.closePath(); ctx.fill()
      // right ear
      ctx.beginPath()
      ctx.moveTo(px + 9,  headCY - 6)
      ctx.lineTo(px + 14, headCY - 16)
      ctx.lineTo(px + 3,  headCY - 12)
      ctx.closePath(); ctx.fill()

      // Inner ears (pink)
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath()
      ctx.moveTo(px - 8,  headCY - 7)
      ctx.lineTo(px - 12, headCY - 14)
      ctx.lineTo(px - 4,  headCY - 11)
      ctx.closePath(); ctx.fill()
      ctx.beginPath()
      ctx.moveTo(px + 8,  headCY - 7)
      ctx.lineTo(px + 12, headCY - 14)
      ctx.lineTo(px + 4,  headCY - 11)
      ctx.closePath(); ctx.fill()

      // Eyes (white + pupil + shine)
      ctx.fillStyle = '#e2e8f0'
      ctx.beginPath(); ctx.arc(px - 4.5, headCY - 1, 3.2, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(px + 4.5, headCY - 1, 3.2, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#1e1b4b'
      ctx.beginPath(); ctx.arc(px - 4, headCY - 1, 1.9, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(px + 5,  headCY - 1, 1.9, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.beginPath(); ctx.arc(px - 3.2, headCY - 1.8, 0.8, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(px + 5.8, headCY - 1.8, 0.8, 0, Math.PI * 2); ctx.fill()

      // Nose (tiny triangle)
      ctx.fillStyle = '#f9a8d4'
      ctx.beginPath()
      ctx.moveTo(px,     headCY + 4)
      ctx.lineTo(px - 2, headCY + 6.5)
      ctx.lineTo(px + 2, headCY + 6.5)
      ctx.closePath(); ctx.fill()

      // Whiskers
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 0.7
      for (const [x1, y1, x2, y2] of [
        [px - 3, headCY + 5,   px - 11, headCY + 3.5],
        [px - 3, headCY + 6.5, px - 11, headCY + 6.5],
        [px - 3, headCY + 8,   px - 11, headCY + 9  ],
        [px + 3, headCY + 5,   px + 11, headCY + 3.5],
        [px + 3, headCY + 6.5, px + 11, headCY + 6.5],
        [px + 3, headCY + 8,   px + 11, headCY + 9  ],
      ] as number[][]) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
      }

      // Tail (wagging with run animation)
      const tailWag = s.onGround ? Math.sin(s.frame * 0.18) * 6 : -8
      ctx.strokeStyle = '#a855f7'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(px + 12, py + 28)
      ctx.quadraticCurveTo(px + 22, py + 20 + tailWag, px + 18, py + 12 + tailWag)
      ctx.stroke()
      ctx.lineCap = 'butt'

      // Legs (running animation)
      const legOff = s.onGround ? Math.sin(s.frame * 0.28) * 5 : 0
      ctx.fillStyle = '#5b21b6';
      (ctx as unknown as { roundRect: (...a: unknown[]) => void })
        .roundRect(px - 9, py + 33 - legOff, 7, 3, 2)
      ctx.fill();
      (ctx as unknown as { roundRect: (...a: unknown[]) => void })
        .roundRect(px + 3, py + 33 + legOff, 7, 3, 2)
      ctx.fill()
    }

    function drawParticles(s: State) {
      for (const p of s.particles) {
        ctx.globalAlpha = p.a
        ctx.fillStyle = p.c
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    function drawHUD(s: State) {
      // Score
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.font = '700 13px monospace'
      ctx.textAlign = 'left'
      ctx.fillText(`${Math.floor(s.score)}m`, 10, 22)

      // Coins
      ctx.fillStyle = '#f59e0b'
      ctx.font = '700 12px monospace'
      ctx.textAlign = 'right'
      ctx.fillText(`🪙 ${s.coins}`, W - 10, 22)
      ctx.textAlign = 'left'

      // Hint
      if (!s.running && !s.dead) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)'
        ctx.font = '12px system-ui'
        ctx.textAlign = 'center'
        ctx.fillText('🐱  Toca / ← → mover  ↑ saltar', W / 2, H / 2 + 8)
        ctx.textAlign = 'left'
      }
    }

    function update() {
      const s = stateRef.current
      if (!s.running || s.dead) return

      s.frame++
      s.score += 0.07 * s.speed
      s.speed = Math.min(7, 2.8 + s.score * 0.004)

      // Lane slide
      const targetX = LANE_X[s.targetLane]
      if (Math.abs(s.laneX - targetX) < LANE_SPEED) {
        s.laneX = targetX
        s.lane = s.targetLane
      } else {
        s.laneX += Math.sign(targetX - s.laneX) * LANE_SPEED
      }

      // Jump physics
      if (!s.onGround) {
        s.jumpV += GRAVITY
        s.jumpY -= s.jumpV
        if (s.jumpY <= 0) {
          s.jumpY = 0
          s.jumpV = 0
          s.onGround = true
        }
      }

      // Spawn obstacles
      if (s.frame % Math.max(28, Math.round(80 / s.speed)) === 0) {
        const lane = Math.floor(Math.random() * 3)
        const type = Math.random() < 0.35 ? 1 : 0
        s.obstacles.push({ lane, z: OBS_SPAWN_Z, type })
      }

      // Spawn coins
      if (s.frame % 45 === 0 && Math.random() < 0.7) {
        const lane = Math.floor(Math.random() * 3)
        s.coinItems.push({ lane, z: OBS_SPAWN_Z, collected: false })
      }

      // Move objects
      const dz = s.speed * 0.0095
      s.obstacles = s.obstacles.map(o => ({ ...o, z: o.z + dz })).filter(o => o.z < 1.3)
      s.coinItems = s.coinItems.map(c => ({ ...c, z: c.z + dz })).filter(c => c.z < 1.3)

      // Coin collection
      for (const coin of s.coinItems) {
        if (coin.collected) continue
        if (coin.z > OBS_HIT_Z - 0.05 && coin.lane === s.lane) {
          coin.collected = true
          s.coins++
          setDisplayCoins(s.coins)
          spawnParticles(s.laneX, GROUND_Y - 30, '#f59e0b')
        }
      }

      // Collision detection — use visual X position so lane-change animation
      // doesn't cause false positives mid-slide.
      for (const obs of s.obstacles) {
        if (obs.z < OBS_HIT_Z) continue
        const obsScreenX = zToScreenX(obs.lane, obs.z)
        const sc = zToScale(obs.z)
        if (Math.abs(s.laneX - obsScreenX) > CHAR_W * 0.42 + 12 * sc) continue
        // If jumping and low obstacle, pass over
        if (obs.type === 1 && s.jumpY > 20) continue
        // Hit!
        s.running = false
        s.dead = true
        spawnParticles(s.laneX, GROUND_Y - CHAR_H / 2, '#7c3aed')
        setDead(true)
        setDisplayScore(Math.floor(s.score))
        return
      }

      // Particles
      s.particles = s.particles
        .map(p => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.15, a: p.a - 0.035 }))
        .filter(p => p.a > 0)

      setDisplayScore(Math.floor(s.score))
    }

    function draw() {
      const s = stateRef.current
      drawTrack()
      drawSpeedLines(s)
      drawCoins(s)
      drawObstacles(s)
      drawCharacter(s)
      drawParticles(s)
      drawHUD(s)
    }

    function loop() {
      update()
      draw()
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  // Keyboard
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (dead) restart(); else jump() }
      if (e.code === 'ArrowLeft') { e.preventDefault(); changeLane(-1) }
      if (e.code === 'ArrowRight') { e.preventDefault(); changeLane(1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dead])

  // Touch swipe
  function onTouchStart(e: React.TouchEvent) {
    touchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (!touchRef.current) return
    const dx = e.changedTouches[0].clientX - touchRef.current.x
    const dy = e.changedTouches[0].clientY - touchRef.current.y
    touchRef.current = null
    if (dead) { restart(); return }
    if (Math.abs(dx) > Math.abs(dy)) {
      if (Math.abs(dx) > 25) changeLane(dx < 0 ? -1 : 1)
    } else {
      if (dy < -25) jump()
      if (!stateRef.current.running) { stateRef.current.running = true; setStarted(true) }
    }
  }

  function restart() {
    stateRef.current = initState()
    setDead(false)
    setDisplayScore(0)
    setDisplayCoins(0)
    setStarted(false)
  }

  return (
    <div style={{ position: 'relative', touchAction: 'none', userSelect: 'none' }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        style={{ width: '100%', display: 'block', cursor: 'pointer' }}
        onPointerDown={() => { if (!started && !dead) { stateRef.current.running = true; setStarted(true) } else if (dead) restart() }}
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
          <p style={{ fontWeight: 700, fontSize: 15 }}>¡El gatito chocó!</p>
          <div style={{ display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-2)' }}>
            <span>🏃 {displayScore}m</span>
            <span>🪙 {displayCoins}</span>
          </div>
          <button
            onClick={restart}
            className="btn btn-primary btn-sm"
            style={{ marginTop: 4 }}
          >
            Reintentar
          </button>
        </div>
      )}
    </div>
  )
}
