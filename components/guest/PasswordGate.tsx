'use client'

import { useState } from 'react'

interface Props {
  sessionId: string
  sessionTitle: string
  onSuccess: () => void
}

export default function PasswordGate({ sessionId, sessionTitle, onSuccess }: Props) {
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!password.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/sessions/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, password: password.trim().toUpperCase() }),
      })
      if (res.ok) {
        // Store validated flag in sessionStorage so refresh doesn't re-ask
        try { sessionStorage.setItem(`pwd_ok_${sessionId}`, '1') } catch { /* ignore */ }
        onSuccess()
      } else {
        const j = await res.json() as { error?: string }
        setError(j.error ?? 'Contraseña incorrecta')
      }
    } catch {
      setError('Error de red. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#07070f', padding: 24,
    }}>
      <div style={{
        width: '100%', maxWidth: 380,
        background: '#0d0d1a', border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 20, padding: 32,
        boxShadow: '0 32px 80px rgba(0,0,0,0.5)',
      }}>
        {/* Icon */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <span style={{ fontSize: 40 }}>🔐</span>
        </div>

        <h1 style={{ fontSize: 18, fontWeight: 700, textAlign: 'center', marginBottom: 4 }}>
          Sesión privada
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-2)', textAlign: 'center', marginBottom: 24 }}>
          <strong style={{ color: 'var(--text)' }}>{sessionTitle}</strong>
          <br />Ingresa la contraseña de acceso para continuar.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="text"
            value={password}
            onChange={e => setPassword(e.target.value.toUpperCase())}
            placeholder="Contraseña de acceso"
            maxLength={12}
            autoComplete="off"
            autoFocus
            style={{
              width: '100%', padding: '10px 14px',
              background: 'rgba(255,255,255,0.05)',
              border: error ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(255,255,255,0.1)',
              borderRadius: 12, color: '#f1f5f9', fontSize: 18,
              fontFamily: 'monospace', letterSpacing: 4, textAlign: 'center',
              outline: 'none', boxSizing: 'border-box',
            }}
          />

          {error && (
            <p style={{ fontSize: 12, color: '#f87171', textAlign: 'center', margin: 0 }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password.trim()}
            className="btn btn-primary"
            style={{ marginTop: 4 }}
          >
            {loading ? 'Verificando…' : 'Entrar →'}
          </button>
        </form>

        <p style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'center', marginTop: 20 }}>
          El host de la sesión tiene la contraseña de acceso.
        </p>
      </div>
    </div>
  )
}
