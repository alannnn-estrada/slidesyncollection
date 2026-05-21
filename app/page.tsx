import Link from 'next/link'
import LandingHero from '@/components/landing/LandingHero'

export default function HomePage() {
  const features = [
    { icon: '⚡', title: 'Sync en tiempo real', desc: 'El host navega slides — todos los alumnos ven el cambio al instante vía Supabase Realtime.' },
    { icon: '🎯', title: 'Encuestas por slide', desc: 'Activa una encuesta en cualquier momento. Resultados en vivo con porcentajes animados.' },
    { icon: '🔥', title: 'Reacciones flotantes', desc: 'Emojis animados visibles en todos los dispositivos. Optimizado para datos móviles.' },
    { icon: '📱', title: 'Sin registro para alumnos', desc: 'Entran con QR o código de 6 letras. Sin apps, sin cuentas, sin fricción.' },
    { icon: '🎮', title: '3 mini juegos', desc: 'Runner, pescador y plataformas con mascota gatito para mantener la atención.' },
    { icon: '🔐', title: 'Sesiones privadas', desc: 'Contraseña generada automáticamente. Cambia privacidad y regenera clave en cualquier momento.' },
    { icon: '📝', title: 'Notas del orador', desc: 'Anota lo que quieres decir en cada slide. Solo el host las ve, tus alumnos no.' },
    { icon: '🎉', title: 'Confeti automático', desc: 'Configura en qué slide se lanza el confeti. Todos lo ven al mismo tiempo.' },
    { icon: '📽', title: 'Modo proyector', desc: 'Vista fullscreen para el cañón del salón. Muestra QR grande mientras esperan.' },
  ]
  const stats = [
    { value: '<200ms', label: 'latencia de sync' },
    { value: '0',      label: 'apps que instalar' },
    { value: '3',      label: 'mini juegos incluidos' },
  ]

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(ellipse, rgba(124,58,237,0.13) 0%, transparent 70%)', filter: 'blur(80px)', zIndex: 0 }}
      />

      <LandingHero />

      {/* Stats bar */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 pb-16">
        <div className="glass rounded-2xl p-6 grid grid-cols-3 gap-4 text-center">
          {stats.map(s => (
            <div key={s.label}>
              <p className="text-2xl sm:text-3xl font-bold gradient-text">{s.value}</p>
              <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--muted)' }}>{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 max-w-5xl mx-auto px-6 pb-24">
        <h2 className="text-3xl font-bold text-center mb-2">Todo lo que necesitas</h2>
        <p className="text-center mb-12 text-sm" style={{ color: 'var(--muted)' }}>
          Pensado para alumnos con datos móviles y poca paciencia.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map(f => (
            <div key={f.title} className="glass rounded-2xl p-6 transition-all" style={{ borderColor: 'var(--border)' }}>
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 pb-24">
        <h2 className="text-3xl font-bold text-center mb-12">¿Cómo funciona?</h2>
        <div className="grid sm:grid-cols-3 gap-6">
          {[
            { step: '1', icon: '📤', title: 'Sube tu HTML', desc: 'Arrastra tu presentación Reveal.js o HTML con separadores.' },
            { step: '2', icon: '📲', title: 'Comparte el QR', desc: 'Alumnos escanean o escriben el código de 6 letras. Sin apps.' },
            { step: '3', icon: '🚀', title: 'Clase interactiva', desc: 'Navega slides, activa encuestas y recibe reacciones en tiempo real.' },
          ].map(item => (
            <div key={item.step} className="flex flex-col items-center text-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-bold"
                style={{ background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.3)', color: '#a78bfa' }}
              >
                {item.step}
              </div>
              <div className="text-3xl">{item.icon}</div>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 text-center pb-20 px-6">
        <div className="glass max-w-lg mx-auto rounded-3xl p-10">
          <h2 className="text-2xl font-bold mb-3">¿Listo para tu próxima clase?</h2>
          <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
            Crea tu cuenta en segundos y ten tu primera sesión lista antes de que empiece la clase.
          </p>
          <Link
            href="/auth/register"
            className="inline-flex px-8 py-3.5 rounded-2xl font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: 'linear-gradient(135deg, var(--purple), var(--cyan))' }}
          >
            Empezar gratis →
          </Link>
          <p className="text-xs mt-4" style={{ color: 'var(--muted)' }}>Sin tarjeta. Sin compromisos.</p>
        </div>
      </section>

      {/* Footer / Credits */}
      <footer className="relative z-10 border-t pb-10 pt-8 px-6" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
            <span className="gradient-text font-extrabold text-sm">SlideSyncollection</span>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>— Presentaciones interactivas para el aula</span>
          </div>

          {/* Special credits */}
          <a
            href="https://github.com/alannnn-estrada"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-4 py-2 rounded-full transition-opacity hover:opacity-80"
            style={{ background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.25)' }}
          >
            <span className="text-lg">⭐</span>
            <div>
              <p className="text-[11px] font-medium" style={{ color: '#a78bfa' }}>Creado por</p>
              <p className="text-xs font-bold gradient-text">Alann Estrada</p>
            </div>
          </a>

          <p className="text-xs" style={{ color: 'var(--muted)' }}>Next.js · Supabase · Canvas API</p>
        </div>
      </footer>
    </main>
  )
}
