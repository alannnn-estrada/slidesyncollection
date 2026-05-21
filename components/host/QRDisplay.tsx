'use client'

import { useEffect, useState } from 'react'

interface Props {
  code: string
  /** 'md' = sidebar default (180px), 'lg' = projector/modal (300px) */
  size?: 'md' | 'lg'
  /** Hide the enlarge button (e.g. when already large) */
  hideModal?: boolean
}

export default function QRDisplay({ code, size = 'md', hideModal = false }: Props) {
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [joinUrl, setJoinUrl]     = useState('')
  const [showModal, setShowModal] = useState(false)

  const displayPx = size === 'lg' ? 300 : 180

  useEffect(() => {
    setJoinUrl(`${window.location.origin}/s/${code}`)
  }, [code])

  useEffect(() => {
    if (!joinUrl) return
    import('qrcode').then((QRCode) => {
      QRCode.toDataURL(joinUrl, {
        width: 512, margin: 2,
        color: { dark: '#ffffff', light: '#090910' },
      }).then(setQrDataUrl)
    })
  }, [joinUrl])

  return (
    <>
      <div className="flex flex-col items-center gap-3">
        {qrDataUrl ? (
          <div
            className="relative group rounded-xl overflow-hidden"
            style={{ width: displayPx, height: displayPx, cursor: hideModal ? 'default' : 'pointer' }}
            onClick={() => !hideModal && setShowModal(true)}
            role={hideModal ? undefined : 'button'}
            title={hideModal ? undefined : 'Ampliar QR'}
          >
            <img
              src={qrDataUrl}
              alt="QR de acceso"
              style={{ width: displayPx, height: displayPx, display: 'block' }}
              className="rounded-xl"
            />
            {!hideModal && (
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 rounded-xl">
                <span className="text-white text-sm font-semibold bg-black/50 px-3 py-1 rounded-full">
                  🔍 Ampliar
                </span>
              </div>
            )}
          </div>
        ) : (
          <div
            className="rounded-xl bg-white/5 animate-pulse"
            style={{ width: displayPx, height: displayPx }}
          />
        )}

        <div className="text-center">
          <p className="text-3xl font-bold font-mono tracking-widest gradient-text">{code}</p>
          <p className="text-xs mt-1 text-[var(--muted)]">{joinUrl || `…/s/${code}`}</p>
        </div>

        {!hideModal && (
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-ghost btn-sm w-full"
            style={{ fontSize: 12 }}
          >
            🔍 Ampliar para escanear
          </button>
        )}
      </div>

      {/* ── Modal ──────────────────────────────────────────────────────────── */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-6"
          style={{ background: 'rgba(3,3,14,0.88)', backdropFilter: 'blur(6px)' }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="flex flex-col items-center gap-4 rounded-2xl p-6 w-full max-w-xs"
            style={{ background: 'var(--bg-2)', border: '1px solid var(--border-2)' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between w-full">
              <h3 className="font-semibold text-sm">Únete a la sesión</h3>
              <button onClick={() => setShowModal(false)} className="btn btn-ghost btn-sm btn-icon">✕</button>
            </div>
            {qrDataUrl && (
              <img src={qrDataUrl} alt="QR" className="rounded-xl w-full aspect-square" />
            )}
            <div className="text-center">
              <p className="text-4xl font-bold font-mono tracking-widest gradient-text">{code}</p>
              <p className="text-xs mt-1 text-[var(--muted)] break-all">{joinUrl}</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
