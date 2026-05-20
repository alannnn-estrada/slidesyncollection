'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function RegisterPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) { setError('Las contraseñas no coinciden'); return }
    setLoading(true)
    setError('')
    const supabase = createClient()
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      router.push('/dashboard')
      router.refresh()
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden bg-[#07070f]">
      {/* glow */}
      <div className="absolute top-[-200px] left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[radial-gradient(circle,rgba(124,58,237,0.15)_0%,transparent_70%)] pointer-events-none" />

      <div className="w-full max-w-[400px] relative z-10 bg-[#0d0d1a]/90 border border-white/[0.14] rounded-3xl px-8 py-9 shadow-[0_24px_80px_rgba(0,0,0,0.5),0_0_0_1px_rgba(124,58,237,0.1)] page-enter">
        <div className="flex justify-center mb-7">
          <span className="gradient-text text-[22px] font-extrabold">SlideSyncollection</span>
        </div>

        <h1 className="text-[22px] font-bold text-center mb-1.5 text-[#f1f5f9]">Crear cuenta</h1>
        <p className="text-sm text-[#94a3b8] text-center mb-7 leading-relaxed">
          Regístrate para crear sesiones de presentación interactivas.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="tu@email.com"
              autoComplete="email"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="mínimo 6 caracteres"
              autoComplete="new-password"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm">Confirmar contraseña</Label>
            <Input
              id="confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              placeholder="repite tu contraseña"
              autoComplete="new-password"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/25 rounded-xl px-3.5 py-2.5 text-red-400 text-sm">
              {error}
            </div>
          )}

          <Button type="submit" disabled={loading} size="lg" className="w-full mt-1">
            {loading ? (
              <><span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> Creando…</>
            ) : 'Crear cuenta'}
          </Button>
        </form>

        <p className="text-sm text-[#94a3b8] text-center mt-6">
          ¿Ya tienes cuenta?{' '}
          <Link href="/auth/login" className="text-[#a855f7] font-semibold hover:underline underline-offset-4">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  )
}
