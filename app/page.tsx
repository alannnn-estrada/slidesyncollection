import Link from 'next/link'
import LandingHero from '@/components/landing/LandingHero'

export default function HomePage() {
  const features = [
    { icon: '⚡', title: 'Sync en tiempo real', desc: 'El host navega slides — todos los alumnos ven el cambio al instante.' },
    { icon: '🎯', title: 'Encuestas por slide', desc: 'Activa una encuesta en cualquier momento. Resultados en vivo con porcentajes.' },
    { icon: '🔥', title: 'Reacciones', desc: 'Emojis flotantes visibles para todos. Optimizado para datos móviles.' },
    { icon: '📱', title: 'Sin registro', desc: 'Los alumnos entran con QR o código. Sin apps, sin cuentas.' },
    { icon: '🎮', title: 'Mini juego', desc: 'Endless runner para los momentos de espera — mantén la atención.' },
    { icon: '🔐', title: 'Sesiones privadas', desc: 'Cada sesión tiene código único de 6 caracteres. Solo quien tiene el código entra.' },
  ]

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      {/* Gradient blobs */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse, rgba(124,58,237,0.15) 0%, transparent 70%)',
          filter: 'blur(60px)',
          zIndex: 0,
        }}
      />

      <LandingHero />

      {/* Features */}
      <section id="features" className="relative z-10 max-w-5xl mx-auto px-6 pb-24">
        <h2 className="text-3xl font-bold text-center mb-2">Todo lo que necesitas</h2>
        <p className="text-center mb-12 text-sm" style={{ color: 'var(--muted)' }}>
          Pensado para alumnos con datos móviles y poca paciencia.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f) => (
            <div
              key={f.title}
              className="glass rounded-2xl p-6 transition-colors"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 text-center pb-24 px-6">
        <h2 className="text-2xl font-bold mb-3">¿Listo para tu próxima clase?</h2>
        <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
          Crea tu cuenta y tendrás tu primera sesión en 2 minutos.
        </p>
        <Link
          href="/auth/register"
          className="inline-flex px-8 py-3.5 rounded-2xl font-semibold text-white"
          style={{ background: 'linear-gradient(135deg, var(--purple), var(--cyan))' }}
        >
          Empezar gratis →
        </Link>
      </section>
    </main>
  )
}
