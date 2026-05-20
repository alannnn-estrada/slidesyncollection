'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Session } from '@/lib/supabase/types'
import { Button, buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface Props {
  sessions: Session[]
  email: string
}

export default function DashboardClient({ sessions: initial, email }: Props) {
  const [sessions, setSessions] = useState(initial)

  async function deleteSession(id: string) {
    const res = await fetch(`/api/sessions/${id}`, { method: 'DELETE' })
    if (res.ok) setSessions((s) => s.filter((x) => x.id !== id))
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_50%_-100px,rgba(124,58,237,0.12)_0%,transparent_60%)] bg-[#07070f]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-5 border-b border-white/9 gap-4 flex-wrap">
        <div>
          <span className="gradient-text text-xl font-extrabold">SlideSyncollection 🐱</span>
          <p className="text-xs text-[#94a3b8] mt-0.5">{email}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/session/new" className={buttonVariants({ size: 'default' })}>
            + Nueva sesión
          </Link>
          <LogoutBtn />
        </div>
      </header>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex items-center gap-2.5 mb-5">
          <h2 className="text-base font-semibold text-[#f1f5f9]">Mis sesiones</h2>
          <Badge variant="purple">{sessions.length}</Badge>
        </div>

        {sessions.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
            {sessions.map((s) => (
              <SessionCard key={s.id} session={s} onDelete={deleteSession} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function SessionCard({ session, onDelete }: { session: Session; onDelete: (id: string) => Promise<void> }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const statusMap = {
    waiting: { label: 'En espera', variant: 'waiting' as const },
    live: { label: '● En vivo', variant: 'live' as const },
    ended: { label: 'Terminada', variant: 'ended' as const },
  }
  const status = statusMap[session.status]

  async function handleDelete() {
    setDeleting(true)
    await onDelete(session.id)
    setDeleting(false)
    setConfirmDelete(false)
  }

  return (
    <Card className="flex flex-col gap-0 p-0">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2.5">
          <CardTitle className="line-clamp-2">{session.title}</CardTitle>
          <Badge variant={status.variant} className="shrink-0">{status.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-0 pb-3">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="flex items-center gap-1.5 bg-white/5 border border-white/9 rounded-lg px-2 py-1 text-xs">
            <span className="text-[#475569]">Código</span>
            <strong className="font-mono text-[#22d3ee] tracking-wide">{session.code}</strong>
          </span>
          <span className="text-xs text-[#94a3b8]">{session.total_slides} slides</span>
          <span className="text-xs text-[#94a3b8]">
            {new Date(session.created_at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
          </span>
        </div>
      </CardContent>

      <CardFooter className="pt-0 gap-1.5 flex-wrap">
        <Link
          href={`/host/${session.id}`}
          className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'flex-1 justify-center min-w-[80px]')}
        >
          Gestionar
        </Link>
        <Link
          href={`/s/${session.code}`}
          target="_blank"
          className={cn(buttonVariants({ variant: 'secondary', size: 'icon-sm' }))}
          title="Ver vista invitado"
        >
          ↗
        </Link>
        <Link
          href={`/projector/${session.id}`}
          target="_blank"
          className={cn(buttonVariants({ variant: 'secondary', size: 'icon-sm' }))}
          title="Modo proyector"
        >
          📽
        </Link>

        {!confirmDelete ? (
          <Button
            variant="destructive"
            size="icon-sm"
            onClick={() => setConfirmDelete(true)}
            title="Eliminar sesión"
          >
            🗑
          </Button>
        ) : (
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-xs text-red-400 font-semibold whitespace-nowrap">¿Eliminar?</span>
            <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
              {deleting ? <span className="spinner spinner-sm" /> : 'Sí'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>No</Button>
          </div>
        )}
      </CardFooter>
    </Card>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center text-center py-16 px-6 gap-3 bg-[#0d0d1a]/60 border border-dashed border-white/14 rounded-3xl">
      <div className="text-5xl leading-none">🎓</div>
      <h3 className="text-lg font-semibold text-[#f1f5f9]">Sin sesiones todavía</h3>
      <p className="text-sm text-[#94a3b8] max-w-[300px] leading-relaxed mb-2">
        Crea tu primera sesión interactiva y compártela con tus alumnos.
      </p>
      <Link href="/session/new" className={buttonVariants({ size: 'lg' })}>
        Crear primera sesión
      </Link>
    </div>
  )
}

function LogoutBtn() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function logout() {
    setLoading(true)
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/auth/login')
    router.refresh()
  }

  return (
    <Button variant="ghost" size="sm" onClick={logout} disabled={loading}>
      {loading ? <span className="spinner spinner-sm" /> : 'Salir'}
    </Button>
  )
}
