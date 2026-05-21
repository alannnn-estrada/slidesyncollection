'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export default function NewSessionPage() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [isPublic, setIsPublic] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file) { setError('Selecciona un archivo HTML'); return }
    setLoading(true)
    setError('')

    const formData = new FormData()
    formData.append('title', title)
    formData.append('file', file)
    formData.append('is_public', String(isPublic))

    const res = await fetch('/api/sessions', { method: 'POST', body: formData })
    const json = await res.json()

    if (!res.ok) {
      setError(json.error || 'Error creando sesión')
      setLoading(false)
    } else {
      router.push(`/host/${json.session.id}`)
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped && (dropped.name.endsWith('.html') || dropped.name.endsWith('.htm'))) {
      setFile(dropped)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[radial-gradient(ellipse_at_50%_0%,rgba(124,58,237,0.12)_0%,transparent_60%)] bg-[#07070f]">
      <div className="w-full max-w-[480px] bg-[#0d0d1a]/95 border border-white/[0.14] rounded-3xl p-8 shadow-[0_32px_80px_rgba(0,0,0,0.5)] page-enter">

        {/* Header row */}
        <div className="flex items-center justify-between mb-7">
          <Link href="/dashboard" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            ← Dashboard
          </Link>
          <span className="gradient-text text-base font-extrabold opacity-70">SlideSyncollection</span>
        </div>

        <h1 className="text-[22px] font-bold text-[#f1f5f9] mb-1.5">Nueva sesión</h1>
        <p className="text-sm text-[#94a3b8] mb-7 leading-relaxed">
          Sube tu presentación HTML y obtén un código de acceso en segundos.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Título de la sesión</Label>
            <Input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ej: Métodos numéricos — Bisección"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Archivo HTML</Label>
            <div
              className={cn(
                'border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors',
                file
                  ? 'border-[#7c3aed] bg-[#7c3aed]/6'
                  : dragOver
                  ? 'border-[#7c3aed] bg-[#7c3aed]/6'
                  : 'border-white/14 bg-white/4 hover:border-[#7c3aed] hover:bg-[#7c3aed]/6'
              )}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-3xl">📄</div>
                  <p className="text-sm font-medium text-[#f1f5f9]">{file.name}</p>
                  <p className="text-xs text-[#94a3b8]">{(file.size / 1024).toFixed(1)} KB</p>
                  <Badge variant="purple">Listo para subir</Badge>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="text-3xl">⬆️</div>
                  <p className="text-sm font-medium text-[#f1f5f9]">Arrastra o haz clic para seleccionar</p>
                  <p className="text-xs text-[#94a3b8]">Archivos .html hasta 5 MB</p>
                </div>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".html,.htm"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>

          {/* Privacy toggle */}
          <div
            className={cn(
              'flex items-start gap-3 rounded-2xl p-4 cursor-pointer transition-colors border',
              isPublic
                ? 'bg-white/4 border-white/9 hover:border-white/20'
                : 'bg-red-500/6 border-red-500/25 hover:border-red-500/40'
            )}
            onClick={() => setIsPublic(v => !v)}
          >
            <span className="text-xl mt-0.5">{isPublic ? '🌐' : '🔐'}</span>
            <div className="flex-1">
              <p className="text-sm font-semibold text-[#f1f5f9]">
                {isPublic ? 'Sesión pública' : 'Sesión privada'}
              </p>
              <p className="text-xs text-[#94a3b8] leading-relaxed mt-0.5">
                {isPublic
                  ? 'Cualquiera con el código QR puede entrar.'
                  : 'Se generará una contraseña de 8 caracteres. Solo quien la tenga puede unirse.'}
              </p>
            </div>
            <div className={cn(
              'w-10 h-6 rounded-full relative transition-colors shrink-0 mt-0.5',
              isPublic ? 'bg-white/15' : 'bg-red-500/70'
            )}>
              <span className={cn(
                'absolute top-1 w-4 h-4 rounded-full bg-white transition-all',
                isPublic ? 'left-1' : 'left-5'
              )} />
            </div>
          </div>

          {/* Formats info */}
          <div className="bg-white/4 border border-white/9 rounded-xl p-4">
            <p className="text-xs font-semibold text-[#f1f5f9] mb-2.5">Formatos soportados</p>
            <ul className="flex flex-col gap-2">
              {[
                ['Reveal.js', 'Presentaciones completas detectadas automáticamente'],
                ['<!-- slide -->', 'Separador manual entre diapositivas'],
                ['<section>', 'Secciones HTML como diapositivas individuales'],
              ].map(([tag, desc]) => (
                <li key={tag} className="flex items-center gap-2 text-xs text-[#94a3b8]">
                  <code className="bg-[#7c3aed]/18 text-[#a855f7] px-1.5 py-0.5 rounded text-[11px] font-mono shrink-0">
                    {tag}
                  </code>
                  {desc}
                </li>
              ))}
            </ul>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/25 rounded-xl px-3.5 py-2.5 text-red-400 text-sm">
              {error}
            </div>
          )}

          <Button type="submit" disabled={loading || !title || !file} size="lg" className="w-full">
            {loading ? (
              <><span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> Creando sesión…</>
            ) : 'Crear sesión →'}
          </Button>
        </form>
      </div>
    </div>
  )
}
