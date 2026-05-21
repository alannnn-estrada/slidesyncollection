'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export default function LandingHero() {
  const heroRef    = useRef<HTMLDivElement>(null)
  const titleRef   = useRef<HTMLHeadingElement>(null)
  const subRef     = useRef<HTMLParagraphElement>(null)
  const ctaRef     = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const origin     = typeof window !== 'undefined' ? window.location.origin : 'localhost:3000'

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Entrance animation
      gsap.fromTo(
        titleRef.current,
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }
      )
      gsap.fromTo(
        subRef.current,
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.9, delay: 0.15, ease: 'power3.out' }
      )
      gsap.fromTo(
        ctaRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.7, delay: 0.3, ease: 'power3.out' }
      )
      gsap.fromTo(
        previewRef.current,
        { opacity: 0, y: 60, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 1, delay: 0.45, ease: 'power3.out' }
      )

      // Scroll parallax on preview
      gsap.to(previewRef.current, {
        y: -40,
        ease: 'none',
        scrollTrigger: {
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      })
    }, heroRef)

    return () => ctx.revert()
  }, [])

  return (
    <section ref={heroRef} className="relative z-10 min-h-screen flex flex-col items-center justify-center text-center px-6 pt-20 pb-16 gap-8">
      <div className="max-w-3xl">
        {/* Badge */}
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-6"
          style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#a78bfa' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
          Presentaciones interactivas para el aula
        </div>

        <h1 ref={titleRef} className="text-5xl sm:text-6xl font-bold leading-tight mb-4" style={{ opacity: 0 }}>
          Clases que{' '}
          <span className="gradient-text">no aburren</span>
        </h1>

        <p ref={subRef} className="text-lg sm:text-xl leading-relaxed max-w-xl mx-auto" style={{ color: 'var(--muted)', opacity: 0 }}>
          Sincroniza slides, activa encuestas y recibe reacciones de tus alumnos en tiempo real.
          Sin apps. Sin registro para ellos.
        </p>

        <div ref={ctaRef} className="flex flex-col sm:flex-row gap-3 justify-center mt-8" style={{ opacity: 0 }}>
          <Link
            href="/auth/register"
            className="px-7 py-3.5 rounded-2xl font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, var(--purple), var(--cyan))' }}
          >
            Crear cuenta gratis
          </Link>
          <Link
            href="#features"
            className="px-7 py-3.5 rounded-2xl font-semibold glass transition-colors hover:bg-white/10"
          >
            Ver funciones ↓
          </Link>
        </div>
      </div>

      {/* Preview mockup */}
      <div ref={previewRef} className="w-full max-w-2xl" style={{ opacity: 0 }}>
        <div className="glass rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(124,58,237,0.2)' }}>
          {/* Fake browser bar */}
          <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: 'var(--border)', background: 'rgba(255,255,255,0.02)' }}>
            <div className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-500/60" />
              <span className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <span className="w-3 h-3 rounded-full bg-green-500/60" />
            </div>
            <div className="flex-1 mx-4 h-5 rounded-md text-xs flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--muted)' }}>
              {`${origin}/s/ABC123`}
            </div>
          </div>
          {/* Fake content */}
          <div className="p-8 flex flex-col items-center gap-4" style={{ background: '#0a0a12', minHeight: '200px' }}>
            <div className="w-48 h-3 rounded-full" style={{ background: 'linear-gradient(90deg, var(--purple), var(--cyan))' }} />
            <div className="w-64 h-2 rounded-full" style={{ background: 'var(--border)' }} />
            <div className="w-56 h-2 rounded-full" style={{ background: 'var(--border)' }} />
            <div className="flex gap-3 mt-4">
              {['🔥', '👏', '😮', '💡'].map((e) => (
                <span key={e} className="text-2xl">{e}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
